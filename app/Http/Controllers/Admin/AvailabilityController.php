<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomType;
use App\ReservationStatus;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class AvailabilityController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('rooms.view'), 403);

        $validated = $request->validate([
            'start_date' => ['nullable', 'date'],
            'room_type_id' => ['nullable', 'integer', 'exists:room_types,id'],
        ]);

        $startDate = isset($validated['start_date'])
            ? Carbon::parse($validated['start_date'])->startOfDay()
            : Carbon::today();
        $daysCount = 14;
        $endDate = $startDate->copy()->addDays($daysCount);

        $dates = [];
        for ($i = 0; $i < $daysCount; $i++) {
            $dates[] = $startDate->copy()->addDays($i)->toDateString();
        }

        $rooms = Room::query()
            ->with('roomType')
            ->where('is_active', true)
            ->when($validated['room_type_id'] ?? null, fn ($q, $id) => $q->where('room_type_id', $id))
            ->orderBy('room_number')
            ->get();

        $reservations = Reservation::query()
            ->with('guest')
            ->whereIn('room_id', $rooms->pluck('id'))
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Pending])
            ->whereDate('check_in_date', '<', $endDate->toDateString())
            ->whereDate('check_out_date', '>', $startDate->toDateString())
            ->get()
            ->groupBy('room_id');

        $rows = [];

        foreach ($rooms as $room) {
            /** @var Collection<int, Reservation> $roomRes */
            $roomRes = $reservations->get($room->id, collect());
            $cells = [];

            foreach ($dates as $date) {
                $roomStatus = $room->status instanceof \BackedEnum ? $room->status->value : (string) $room->status;
                if ($roomStatus === 'maintenance') {
                    $cells[$date] = ['state' => 'maintenance'];

                    continue;
                }

                /** @var Reservation|null $match */
                $match = $roomRes->first(function (Reservation $r) use ($date): bool {
                    $in = Carbon::parse((string) $r->check_in_date)->toDateString();
                    $out = Carbon::parse((string) $r->check_out_date)->toDateString();

                    return $in <= $date && $out > $date;
                });

                if ($match !== null) {
                    $matchStatus = $match->status instanceof \BackedEnum ? $match->status->value : (string) $match->status;
                    $guest = $match->getRelationValue('guest');
                    $guestName = $guest instanceof Guest
                        ? trim($guest->first_name.' '.$guest->last_name)
                        : '';

                    $cells[$date] = [
                        'state' => $matchStatus,
                        'reservation_id' => $match->id,
                        'reservation_number' => $match->reservation_number,
                        'guest_name' => $guestName,
                    ];
                } else {
                    $cells[$date] = ['state' => 'available'];
                }
            }

            $roomTypeRelation = $room->getRelationValue('roomType');
            $roomTypeName = $roomTypeRelation instanceof RoomType
                ? $roomTypeRelation->name
                : ($room->room_type instanceof \BackedEnum ? $room->room_type->value : (string) $room->room_type);

            $rows[] = [
                'id' => $room->id,
                'room_number' => $room->room_number,
                'room_type' => $roomTypeName,
                'price_per_night' => $room->price_per_night,
                'capacity' => $room->capacity,
                'cells' => $cells,
            ];
        }

        return Inertia::render('admin/availability/index', [
            'dates' => $dates,
            'rows' => $rows,
            'roomTypes' => RoomType::orderBy('sort_order')->get(['id', 'name']),
            'filters' => [
                'start_date' => $startDate->toDateString(),
                'room_type_id' => $validated['room_type_id'] ?? null,
            ],
        ]);
    }
}
