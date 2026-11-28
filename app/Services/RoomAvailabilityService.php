<?php

namespace App\Services;

use App\Models\Reservation;
use App\Models\Room;
use App\ReservationStatus;
use App\RoomStatus;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class RoomAvailabilityService
{
    /**
     * @return list<ReservationStatus>
     */
    public function blockingStatuses(): array
    {
        return [
            ReservationStatus::Pending,
            ReservationStatus::Confirmed,
        ];
    }

    /**
     * Return active, non-maintenance rooms that are available for the given date range
     * and optionally match guest capacity and room type.
     *
     * @return Collection<int, Room>
     */
    public function availableRooms(
        string $checkIn,
        string $checkOut,
        ?int $guests = null,
        ?int $roomTypeId = null,
    ): Collection {
        return Room::query()
            ->with(['roomType.amenities', 'roomType.images'])
            ->where('is_active', true)
            ->where('status', RoomStatus::Available)
            ->when($guests !== null && $guests > 0, fn ($query) => $query->where('capacity', '>=', $guests))
            ->when($roomTypeId !== null, fn ($query) => $query->where('room_type_id', $roomTypeId))
            ->whereDoesntHave('reservations', function ($query) use ($checkIn, $checkOut): void {
                $query->where(function ($query): void {
                    $query->where('status', ReservationStatus::Confirmed)
                        ->orWhere(function ($query): void {
                            $query->where('status', ReservationStatus::Pending)
                                ->where(function ($query): void {
                                    $query->whereNull('hold_expires_at')
                                        ->orWhere('hold_expires_at', '>', Carbon::now());
                                });
                        });
                })
                    ->whereDate('check_in_date', '<', $checkOut)
                    ->whereDate('check_out_date', '>', $checkIn);
            })
            ->orderBy('price_per_night')
            ->orderBy('room_number')
            ->get();
    }

    /**
     * Determine whether a specific room is available for the given dates.
     */
    public function isRoomAvailable(
        Room $room,
        string $checkIn,
        string $checkOut,
        ?int $ignoreReservationId = null,
    ): bool {
        if (! $room->is_active || $room->status !== RoomStatus::Available) {
            return false;
        }

        return ! Reservation::overlapping(
            $room->id,
            $checkIn,
            $checkOut,
            $ignoreReservationId,
        )->exists();
    }

    /**
     * @param  Collection<int, Reservation>  $reservations
     * @return array{current: Reservation|null, upcoming: Reservation|null}
     */
    public function reservationContext(Collection $reservations, string $today): array
    {
        $current = $reservations->first(function (Reservation $reservation) use ($today): bool {
            $status = $reservation->getRawOriginal('status');
            $checkIn = $reservation->getRawOriginal('check_in_date');
            $checkOut = $reservation->getRawOriginal('check_out_date');

            return $status === ReservationStatus::Confirmed->value
                && is_string($checkIn) && $checkIn <= $today
                && is_string($checkOut) && $checkOut > $today;
        });

        $upcoming = $reservations
            ->filter(function (Reservation $reservation) use ($today): bool {
                $status = $reservation->getRawOriginal('status');
                $checkIn = $reservation->getRawOriginal('check_in_date');

                return in_array($status, [
                    ReservationStatus::Pending->value,
                    ReservationStatus::Confirmed->value,
                ], true) && is_string($checkIn) && $checkIn >= $today;
            })
            ->sortBy('check_in_date')
            ->first();

        return [
            'current' => $current,
            'upcoming' => $upcoming,
        ];
    }
}
