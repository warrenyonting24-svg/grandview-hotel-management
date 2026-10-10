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
            ReservationStatus::CheckedIn,
        ];
    }

    /**
     * @return Collection<int, Room>
     */
    public function availableRooms(string $checkIn, string $checkOut): Collection
    {
        $isSameDay = Carbon::parse($checkIn)->isToday();

        return Room::query()
            ->where('is_active', true)
            ->where('status', '!=', RoomStatus::Maintenance)
            ->when($isSameDay, function ($query): void {
                $query->where('status', '!=', RoomStatus::Occupied);
            })
            ->whereDoesntHave('reservations', function ($query) use ($checkIn, $checkOut): void {
                $query->whereIn('status', $this->blockingStatuses())
                    ->whereDate('check_in_date', '<', $checkOut)
                    ->whereDate('check_out_date', '>', $checkIn);
            })
            ->orderBy('room_number')
            ->get(['id', 'room_number', 'room_type', 'floor', 'capacity', 'price_per_night', 'status', 'description', 'image_path']);
    }

    /**
     * @param  Collection<int, Reservation>  $reservations
     * @return array{current: Reservation|null, upcoming: Reservation|null}
     */
    public function reservationContext(Collection $reservations, string $today): array
    {
        $current = $reservations->first(fn (Reservation $reservation): bool => $reservation->getRawOriginal('status') === ReservationStatus::CheckedIn->value);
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
