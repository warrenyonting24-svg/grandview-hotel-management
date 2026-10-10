<?php

namespace App\Http\Controllers;

use App\FolioChargeStatus;
use App\Models\Payment;
use App\Models\Reservation;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CheckInOutController extends Controller
{
    public function index(Request $request): Response
    {
        $canManage = $request->user()?->can('checkin.perform') || $request->user()?->can('checkout.perform');
        $canOverride = $request->user()?->isSuperAdmin() || $request->user()?->hasRole('manager');

        $search = $request->validate(['search' => ['nullable', 'string', 'max:100']])['search'] ?? null;

        $today = Carbon::today()->toDateString();
        $like = $search ? "%{$search}%" : null;

        /** @var Builder<Reservation> $base */
        $base = Reservation::query()->with(['guest', 'room', 'payments']);

        $arrivals = (clone $base)
            ->where('status', ReservationStatus::Confirmed)
            ->whereDate('check_in_date', $today)
            ->when($like, function ($q) use ($like) {
                $q->where(function ($q) use ($like) {
                    $q->where('reservation_number', 'like', $like)
                        ->orWhereHas('guest', fn ($q) => $q
                            ->where('first_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like));
                });
            })
            ->orderBy('check_in_date')
            ->get();
        $arrivals->each->append(['total_paid', 'remaining_balance']);

        $departures = (clone $base)
            ->where('status', ReservationStatus::CheckedIn)
            ->whereDate('check_out_date', $today)
            ->when($like, function ($q) use ($like) {
                $q->where(function ($q) use ($like) {
                    $q->where('reservation_number', 'like', $like)
                        ->orWhereHas('guest', fn ($q) => $q
                            ->where('first_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like));
                });
            })
            ->orderBy('check_out_date')
            ->get();
        $departures->each->append(['total_paid', 'remaining_balance']);

        return Inertia::render('check-in-out/index', [
            'arrivals' => $arrivals,
            'departures' => $departures,
            'canManage' => $canManage,
            'canOverride' => $canOverride,
            'filters' => ['search' => $search],
        ]);
    }

    public function checkIn(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('checkin.perform'), 403);

        DB::transaction(function () use ($reservation): void {
            $reservation = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

            if ($reservation->status !== ReservationStatus::Confirmed) {
                throw ValidationException::withMessages([
                    'reservation' => 'Only confirmed reservations can be checked in.',
                ]);
            }

            $room = $reservation->room()->lockForUpdate()->first();

            if (! $room || ! $room->is_active) {
                throw ValidationException::withMessages([
                    'reservation' => 'The room is inactive and cannot be checked into.',
                ]);
            }

            if ($room->status === RoomStatus::Cleaning) {
                throw ValidationException::withMessages([
                    'reservation' => "Room {$room->room_number} is currently being cleaned and must be marked ready before check-in.",
                ]);
            }

            if ($room->status === RoomStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'reservation' => "Room {$room->room_number} is under maintenance and cannot be checked into.",
                ]);
            }

            if ($room->status === RoomStatus::Occupied || $room->reservations()
                ->where('id', '!=', $reservation->id)
                ->where('status', ReservationStatus::CheckedIn)
                ->lockForUpdate()
                ->exists()) {
                throw ValidationException::withMessages([
                    'reservation' => 'The room is already occupied.',
                ]);
            }

            $reservation->update([
                'status' => ReservationStatus::CheckedIn,
                'checked_in_at' => Carbon::now(),
            ]);

            $room->update(['status' => RoomStatus::Occupied]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest checked in successfully.')]);

        return back();
    }

    public function checkOut(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('checkout.perform'), 403);

        $validated = $request->validate([
            'payment_amount' => ['nullable', 'numeric', 'min:0'],
            'payment_method' => ['nullable', 'string', Rule::enum(PaymentMethod::class)],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'override_unsettled_balance' => ['nullable', 'boolean'],
            'override_reason' => ['nullable', 'string', 'max:500'],
        ]);

        if (! empty($validated['payment_amount']) && (float) $validated['payment_amount'] > 0) {
            $request->validate([
                'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            ]);
        }

        if ($request->boolean('override_unsettled_balance')) {
            $request->validate([
                'override_reason' => ['required', 'string', 'min:3', 'max:500'],
            ]);
        }

        DB::transaction(function () use ($reservation, $request): void {
            /** @var Reservation $reservation */
            $reservation = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

            if ($reservation->status !== ReservationStatus::CheckedIn) {
                throw ValidationException::withMessages([
                    'reservation' => 'Only checked-in reservations can be checked out.',
                ]);
            }

            $room = $reservation->room()->lockForUpdate()->first();

            if (! $room) {
                throw ValidationException::withMessages([
                    'reservation' => 'The reservation room is unavailable.',
                ]);
            }

            // Recalculate actual remaining balance from the database with pessimistic locking
            $totalCharges = (string) ($reservation->charges()
                ->where('status', FolioChargeStatus::Active)
                ->lockForUpdate()
                ->sum('total_amount') ?? '0.00');

            if (bccomp($totalCharges, '0.00', 2) <= 0) {
                $totalCharges = bcadd((string) $reservation->total_amount, '0.00', 2);
            }

            $totalPaid = (string) ($reservation->payments()
                ->where('status', PaymentStatus::Paid)
                ->lockForUpdate()
                ->sum('amount') ?? '0.00');

            $diffBalance = bcsub($totalCharges, $totalPaid, 2);
            $remainingBalance = bccomp($diffBalance, '0.00', 2) > 0 ? $diffBalance : '0.00';

            $inputPayment = (string) ($request->input('payment_amount') ?? '0.00');
            $paymentAmount = bcadd(is_numeric($inputPayment) ? $inputPayment : '0.00', '0.00', 2);
            $hasPayment = bccomp($paymentAmount, '0.00', 2) > 0;
            $overrideUnsettled = $request->boolean('override_unsettled_balance');

            // 1. Validate payment amount does not exceed outstanding balance
            if ($hasPayment && bccomp($paymentAmount, $remainingBalance, 2) > 0) {
                throw ValidationException::withMessages([
                    'payment_amount' => "The payment amount (₱{$paymentAmount}) cannot exceed the outstanding balance of ₱{$remainingBalance}.",
                ]);
            }

            // 2. Determine post-payment balance
            $balanceAfterPayment = $hasPayment
                ? bcsub($remainingBalance, $paymentAmount, 2)
                : $remainingBalance;

            // 3. Settle payment if provided
            if ($hasPayment) {
                $staffUser = $request->user();
                $staffInfo = $staffUser ? "Processed by {$staffUser->name} ({$staffUser->email}) at checkout." : 'Processed at checkout.';
                $notes = trim(($request->input('notes') ? $request->input('notes').' — ' : '').$staffInfo);

                Payment::createWithGeneratedNumber([
                    'reservation_id' => $reservation->id,
                    'amount' => $paymentAmount,
                    'payment_method' => $request->input('payment_method'),
                    'payment_date' => Carbon::today()->toDateString(),
                    'status' => PaymentStatus::Paid,
                    'reference_number' => $request->input('reference_number'),
                    'notes' => $notes,
                    'recorded_by_user_id' => auth()->id(),
                ]);
            }

            // 4. Validate whether checkout can proceed with unsettled balance
            if (bccomp($balanceAfterPayment, '0.00', 2) > 0) {
                if (! $overrideUnsettled) {
                    throw ValidationException::withMessages([
                        'payment_amount' => 'An outstanding balance of ₱'.number_format((float) $balanceAfterPayment, 2).' remains. Settle the balance or provide authorized manager override to complete checkout.',
                    ]);
                }

                if (! ($request->user()?->isSuperAdmin() || $request->user()?->isManager())) {
                    throw ValidationException::withMessages([
                        'override_unsettled_balance' => 'Only a Super Admin / Hotel Manager is authorized to override unsettled checkout balances.',
                    ]);
                }

                $overrideReason = $request->input('override_reason');
                $staffName = $request->user()?->name ?? 'Staff';
                $overrideNote = '[Manager Override Checkout]: Checked out with outstanding balance of ₱'.number_format($balanceAfterPayment, 2).". Reason: {$overrideReason} (Authorized by {$staffName})";

                $existingNotes = $reservation->notes ? $reservation->notes."\n" : '';
                $reservation->notes = $existingNotes.$overrideNote;
            }

            // 5. Update reservation status
            $reservation->status = ReservationStatus::CheckedOut;
            $reservation->checked_out_at = Carbon::now();
            $reservation->save();

            // 6. Transition room status to Cleaning (do NOT mark Available)
            if ($room->status === RoomStatus::Occupied) {
                $room->update(['status' => RoomStatus::Cleaning]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest checked out successfully.')]);

        return back();
    }
}
