<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\SystemSetting;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReservationBookingService
{
    public function __construct(
        private RoomAvailabilityService $roomAvailability,
    ) {}

    /**
     * Validate booking dates, stay length, advance window, and room capacity.
     *
     * @throws ValidationException
     */
    public function validateBookingConstraints(
        Room $room,
        Carbon $checkIn,
        Carbon $checkOut,
        int $adults,
        int $children = 0,
        bool $allowPastCheckIn = false,
    ): void {
        if (! $allowPastCheckIn && $checkIn->lt(Carbon::today())) {
            throw ValidationException::withMessages([
                'check_in_date' => 'Check-in date must be today or in the future.',
            ]);
        }

        if ($checkOut->lte($checkIn)) {
            throw ValidationException::withMessages([
                'check_out_date' => 'Check-out date must be after check-in date.',
            ]);
        }

        $nights = (int) $checkIn->diffInDays($checkOut);
        $maxStay = max(1, SystemSetting::getInt('max_stay_nights', 30));

        if ($nights > $maxStay) {
            throw ValidationException::withMessages([
                'check_out_date' => "Maximum stay length is {$maxStay} nights.",
            ]);
        }

        if (! $allowPastCheckIn) {
            $maxAdvanceDays = max(1, SystemSetting::getInt('max_advance_booking_days', 365));
            if ($checkIn->gt(Carbon::today()->addDays($maxAdvanceDays))) {
                throw ValidationException::withMessages([
                    'check_in_date' => "Bookings cannot be made more than {$maxAdvanceDays} days in advance.",
                ]);
            }
        }

        if ($adults < 1 || $children < 0) {
            throw ValidationException::withMessages([
                'adults' => 'At least one adult is required.',
            ]);
        }

        $totalGuests = $adults + $children;
        if ($totalGuests > $room->capacity) {
            throw ValidationException::withMessages([
                'adults' => "Room {$room->room_number} accommodates at most {$room->capacity} guest(s); you selected {$totalGuests}.",
            ]);
        }
    }

    /**
     * Create a reservation inside a locked transaction, preventing overlapping bookings.
     *
     * @param  array{
     *     room_id: int,
     *     guest_id: int,
     *     customer_id?: int|null,
     *     check_in_date: string,
     *     check_out_date: string,
     *     adults: int,
     *     children?: int,
     *     special_requests?: string|null,
     *     notes?: string|null,
     *     status?: ReservationStatus,
     *     hold_hours?: int|null,
     * }  $data
     * @param  array{
     *     amount: numeric-string|float|int,
     *     payment_method: PaymentMethod|string,
     *     reference_number?: string|null,
     *     notes?: string|null,
     *     proof_path?: string|null,
     *     requires_verification: bool,
     * }|null  $paymentData
     *
     * @throws ValidationException
     */
    public function book(
        array $data,
        ?User $actor = null,
        bool $allowPastCheckIn = false,
        ?array $paymentData = null,
    ): Reservation {
        $checkIn = Carbon::parse($data['check_in_date'])->startOfDay();
        $checkOut = Carbon::parse($data['check_out_date'])->startOfDay();
        $adults = (int) $data['adults'];
        $children = (int) ($data['children'] ?? 0);
        $status = $data['status'] ?? ReservationStatus::Pending;

        return DB::transaction(function () use (
            $data,
            $checkIn,
            $checkOut,
            $adults,
            $children,
            $status,
            $actor,
            $allowPastCheckIn,
            $paymentData,
        ): Reservation {
            /** @var Room $room */
            $room = Room::query()->whereKey($data['room_id'])->lockForUpdate()->firstOrFail();

            if (! $room->is_active || $room->status !== RoomStatus::Available) {
                throw ValidationException::withMessages([
                    'room_id' => "Room {$room->room_number} is currently unavailable for booking.",
                ]);
            }

            $this->validateBookingConstraints($room, $checkIn, $checkOut, $adults, $children, $allowPastCheckIn);

            if (Reservation::overlapping(
                $room->id,
                $checkIn->toDateString(),
                $checkOut->toDateString(),
            )->lockForUpdate()->exists()) {
                throw ValidationException::withMessages([
                    'room_id' => "Room {$room->room_number} already has an overlapping reservation for the selected dates.",
                ]);
            }

            $nights = (int) $checkIn->diffInDays($checkOut);
            $pricePerNight = bcadd((string) $room->price_per_night, '0.00', 2);
            $totalAmount = bcmul($pricePerNight, (string) $nights, 2);

            $holdExpiresAt = null;
            if ($status === ReservationStatus::Pending) {
                $holdHours = $data['hold_hours'] ?? max(1, SystemSetting::getInt('pending_hold_hours', 24));
                $holdExpiresAt = Carbon::now()->addHours($holdHours);
            }

            $reservation = Reservation::createWithGeneratedNumber([
                'guest_id' => $data['guest_id'],
                'customer_id' => $data['customer_id'] ?? null,
                'room_id' => $room->id,
                'check_in_date' => $checkIn->toDateString(),
                'check_out_date' => $checkOut->toDateString(),
                'adults' => $adults,
                'children' => $children,
                'status' => $status,
                'price_per_night' => $pricePerNight,
                'number_of_nights' => $nights,
                'total_amount' => $totalAmount,
                'special_requests' => $data['special_requests'] ?? null,
                'notes' => $data['notes'] ?? null,
                'confirmed_at' => $status === ReservationStatus::Confirmed ? Carbon::now() : null,
                'confirmed_by_user_id' => $status === ReservationStatus::Confirmed ? $actor?->id : null,
                'hold_expires_at' => $holdExpiresAt,
            ]);

            if ($paymentData !== null && bccomp((string) $paymentData['amount'], '0.00', 2) > 0) {
                $amount = bcadd((string) $paymentData['amount'], '0.00', 2);

                if (bccomp($amount, $totalAmount, 2) > 0) {
                    throw ValidationException::withMessages([
                        'amount' => "Payment amount (₱{$amount}) cannot exceed the total booking cost of ₱{$totalAmount}.",
                    ]);
                }

                $requiresVerification = (bool) $paymentData['requires_verification'];
                $payment = Payment::createWithGeneratedNumber([
                    'reservation_id' => $reservation->id,
                    'amount' => $amount,
                    'payment_method' => $paymentData['payment_method'],
                    'payment_date' => Carbon::today()->toDateString(),
                    'status' => $requiresVerification ? PaymentStatus::Pending : PaymentStatus::Paid,
                    'reference_number' => $paymentData['reference_number'] ?? null,
                    'notes' => $paymentData['notes'] ?? null,
                    'recorded_by_user_id' => $actor?->id,
                    'proof_path' => $paymentData['proof_path'] ?? null,
                ]);

                if ($requiresVerification) {
                    PaymentVerification::create([
                        'payment_id' => $payment->id,
                        'reservation_id' => $reservation->id,
                        'status' => 'pending',
                    ]);
                }
            }

            AuditLog::record([
                'user_id' => $actor?->id,
                'action' => 'reservation.created',
                'auditable' => $reservation,
                'description' => "Reservation {$reservation->reservation_number} created for room {$room->room_number} ({$nights} night(s), ₱{$totalAmount})",
                'new_values' => [
                    'status' => $reservation->status->value,
                    'room_id' => $room->id,
                    'check_in_date' => $checkIn->toDateString(),
                    'check_out_date' => $checkOut->toDateString(),
                    'total_amount' => $totalAmount,
                ],
            ]);

            return $reservation;
        });
    }

    /**
     * Confirm a pending reservation after re-checking room availability.
     *
     * @throws ValidationException
     */
    public function confirm(Reservation $reservation, User $actor): Reservation
    {
        return DB::transaction(function () use ($reservation, $actor): Reservation {
            /** @var Reservation $locked */
            $locked = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ReservationStatus::Pending) {
                throw ValidationException::withMessages([
                    'status' => "Only pending reservations can be confirmed (current status: {$locked->status->label()}).",
                ]);
            }

            /** @var Room $room */
            $room = Room::query()->whereKey($locked->room_id)->lockForUpdate()->firstOrFail();

            if (! $this->roomAvailability->isRoomAvailable(
                $room,
                $locked->check_in_date->toDateString(),
                $locked->check_out_date->toDateString(),
                $locked->id,
            )) {
                throw ValidationException::withMessages([
                    'room_id' => "Room {$room->room_number} is no longer available for these dates.",
                ]);
            }

            $locked->update([
                'status' => ReservationStatus::Confirmed,
                'confirmed_at' => Carbon::now(),
                'confirmed_by_user_id' => $actor->id,
                'hold_expires_at' => null,
            ]);

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'reservation.confirmed',
                'auditable' => $locked,
                'description' => "Reservation {$locked->reservation_number} confirmed by {$actor->name}",
                'old_values' => ['status' => ReservationStatus::Pending->value],
                'new_values' => ['status' => ReservationStatus::Confirmed->value],
            ]);

            return $locked;
        });
    }

    /**
     * Cancel a reservation, enforcing the customer cancellation window when applicable.
     *
     * @throws ValidationException
     */
    public function cancel(
        Reservation $reservation,
        User $actor,
        ?string $reason = null,
        bool $enforceCustomerWindow = false,
    ): Reservation {
        return DB::transaction(function () use ($reservation, $actor, $reason, $enforceCustomerWindow): Reservation {
            /** @var Reservation $locked */
            $locked = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status, [ReservationStatus::Pending, ReservationStatus::Confirmed], true)) {
                throw ValidationException::withMessages([
                    'status' => "Reservations with status '{$locked->status->label()}' cannot be cancelled.",
                ]);
            }

            if ($enforceCustomerWindow) {
                $minDaysBefore = max(0, SystemSetting::getInt('cancellation_window_days', 2));
                $latestCancelDate = $locked->check_in_date->copy()->subDays($minDaysBefore);

                if (Carbon::today()->gt($latestCancelDate)) {
                    throw ValidationException::withMessages([
                        'status' => "Online cancellation is only allowed at least {$minDaysBefore} day(s) before check-in. Please contact the hotel directly.",
                    ]);
                }
            }

            $previousStatus = $locked->status->value;

            $locked->update([
                'status' => ReservationStatus::Cancelled,
                'cancelled_at' => Carbon::now(),
                'cancelled_by_user_id' => $actor->id,
                'cancellation_reason' => $reason,
                'hold_expires_at' => null,
            ]);

            // Close any pending payment verifications for this cancelled booking
            Payment::query()
                ->where('reservation_id', $locked->id)
                ->where('status', PaymentStatus::Pending)
                ->update([
                    'status' => PaymentStatus::Rejected,
                    'reversed_at' => Carbon::now(),
                    'reversed_by_user_id' => $actor->id,
                    'reversal_reason' => 'Reservation cancelled.',
                ]);

            PaymentVerification::query()
                ->where('reservation_id', $locked->id)
                ->where('status', 'pending')
                ->update([
                    'status' => 'rejected',
                    'rejection_reason' => 'Reservation cancelled.',
                    'verified_by_user_id' => $actor->id,
                    'verified_at' => Carbon::now(),
                ]);

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'reservation.cancelled',
                'auditable' => $locked,
                'description' => "Reservation {$locked->reservation_number} cancelled by {$actor->name}".($reason ? ": {$reason}" : ''),
                'old_values' => ['status' => $previousStatus],
                'new_values' => [
                    'status' => ReservationStatus::Cancelled->value,
                    'cancellation_reason' => $reason,
                ],
            ]);

            return $locked;
        });
    }

    /**
     * Cancel pending reservations whose unpaid hold window has expired.
     */
    public function expirePendingHolds(): int
    {
        $expiredIds = Reservation::query()
            ->where('status', ReservationStatus::Pending)
            ->whereNotNull('hold_expires_at')
            ->where('hold_expires_at', '<=', Carbon::now())
            ->whereDoesntHave('payments', function ($query): void {
                $query->whereIn('status', [PaymentStatus::Paid, PaymentStatus::Pending]);
            })
            ->pluck('id');

        if ($expiredIds->isEmpty()) {
            return 0;
        }

        $count = Reservation::query()
            ->whereIn('id', $expiredIds)
            ->update([
                'status' => ReservationStatus::Cancelled,
                'cancelled_at' => Carbon::now(),
                'cancellation_reason' => 'Pending booking hold expired without payment.',
                'hold_expires_at' => null,
            ]);

        return $count;
    }

    /**
     * Mark confirmed reservations whose check-out date has passed as completed.
     */
    public function completePastReservations(): int
    {
        return Reservation::query()
            ->where('status', ReservationStatus::Confirmed)
            ->whereDate('check_out_date', '<', Carbon::today())
            ->update([
                'status' => ReservationStatus::Completed,
            ]);
    }
}
