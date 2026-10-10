<?php

namespace App\Http\Controllers;

use App\Models\Reservation;
use App\Models\Room;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class HousekeepingController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('housekeeping.view'), 403);

        $filters = $request->validate([
            'status' => ['nullable', 'string', Rule::enum(RoomStatus::class)],
            'floor' => ['nullable', 'integer'],
            'room_type' => ['nullable', 'string', Rule::enum(RoomType::class)],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $search = $filters['search'] ?? null;
        $status = $filters['status'] ?? null;
        $floor = isset($filters['floor']) ? (int) $filters['floor'] : null;
        $roomType = $filters['room_type'] ?? null;

        $query = Room::query()->active();

        if ($status) {
            $query->where('status', $status);
        }

        if ($floor !== null) {
            $query->where('floor', $floor);
        }

        if ($roomType) {
            $query->where('room_type', $roomType);
        }

        if ($search) {
            $like = "%{$search}%";
            $query->where(function ($q) use ($like): void {
                $q->where('room_number', 'like', $like)
                    ->orWhereHas('reservations.guest', function ($q) use ($like): void {
                        $q->where('first_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like);
                    });
            });
        }

        $rooms = $query
            ->with([
                'reservations' => function ($q): void {
                    $q->whereIn('status', [ReservationStatus::CheckedIn, ReservationStatus::CheckedOut])
                        ->latest('updated_at')
                        ->with('guest')
                        ->limit(5);
                },
            ])
            ->orderByRaw("CASE
                WHEN status = 'cleaning' THEN 1
                WHEN status = 'maintenance' THEN 2
                WHEN status = 'occupied' THEN 3
                ELSE 4 END")
            ->orderBy('room_number')
            ->get()
            ->map(function (Room $room): array {
                /** @var Reservation|null $latestCheckedOut */
                $latestCheckedOut = $room->reservations
                    ->first(fn (Reservation $r): bool => $r->status === ReservationStatus::CheckedOut);

                /** @var Reservation|null $currentOccupant */
                $currentOccupant = $room->reservations
                    ->first(fn (Reservation $r): bool => $r->status === ReservationStatus::CheckedIn);

                return [
                    'id' => $room->id,
                    'room_number' => $room->room_number,
                    'room_type' => $room->room_type->value,
                    'floor' => $room->floor,
                    'capacity' => $room->capacity,
                    'price_per_night' => (float) $room->price_per_night,
                    'status' => $room->status->value,
                    'is_active' => $room->is_active,
                    'updated_at' => $room->updated_at?->toIso8601String(),
                    'last_checkout' => $latestCheckedOut ? [
                        'guest_name' => $latestCheckedOut->guest
                            ? "{$latestCheckedOut->guest->first_name} {$latestCheckedOut->guest->last_name}"
                            : 'Guest',
                        'checked_out_at' => $latestCheckedOut->checked_out_at?->toIso8601String(),
                        'reservation_number' => $latestCheckedOut->reservation_number,
                    ] : null,
                    'current_occupant' => $currentOccupant ? [
                        'guest_name' => $currentOccupant->guest
                            ? "{$currentOccupant->guest->first_name} {$currentOccupant->guest->last_name}"
                            : 'Guest',
                        'check_out_date' => $currentOccupant->check_out_date?->toDateString(),
                        'reservation_number' => $currentOccupant->reservation_number,
                    ] : null,
                ];
            });

        // Summary metrics
        $metrics = [
            'total' => Room::active()->count(),
            'cleaning' => Room::active()->where('status', RoomStatus::Cleaning)->count(),
            'available' => Room::active()->where('status', RoomStatus::Available)->count(),
            'occupied' => Room::active()->where('status', RoomStatus::Occupied)->count(),
            'maintenance' => Room::active()->where('status', RoomStatus::Maintenance)->count(),
        ];

        $floors = Room::active()->distinct()->orderBy('floor')->pluck('floor');
        $roomTypes = array_map(fn (RoomType $t): string => $t->value, RoomType::cases());

        return Inertia::render('housekeeping/index', [
            'rooms' => $rooms,
            'metrics' => $metrics,
            'floors' => $floors,
            'roomTypes' => $roomTypes,
            'filters' => $filters,
            'canManage' => true,
        ]);
    }

    public function updateStatus(Request $request, Room $room): RedirectResponse
    {
        abort_unless($request->user()?->can('housekeeping.status_update'), 403);

        $validated = $request->validate([
            'status' => ['required', 'string', Rule::enum(RoomStatus::class)],
        ]);

        $targetStatus = RoomStatus::from($validated['status']);

        DB::transaction(function () use ($room, $targetStatus): void {
            /** @var Room $room */
            $room = Room::query()->whereKey($room->id)->lockForUpdate()->firstOrFail();

            if (! $room->is_active) {
                throw ValidationException::withMessages([
                    'status' => 'Inactive rooms cannot be updated via housekeeping.',
                ]);
            }

            $currentStatus = $room->status;

            // Rule 1: Cannot modify an Occupied room through housekeeping
            if ($currentStatus === RoomStatus::Occupied) {
                throw ValidationException::withMessages([
                    'status' => 'Occupied rooms cannot be updated through housekeeping until the guest checks out.',
                ]);
            }

            // Rule 1b: Cannot modify room if there is an active checked-in reservation
            if ($room->reservations()->where('status', ReservationStatus::CheckedIn)->exists()) {
                throw ValidationException::withMessages([
                    'status' => 'This room has an active checked-in guest and cannot be modified through housekeeping.',
                ]);
            }

            // Rule 2: Cannot modify or return a Maintenance room through normal housekeeping
            if ($currentStatus === RoomStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'status' => 'Rooms under maintenance cannot be updated through housekeeping. Maintenance issues must be resolved in Room Management.',
                ]);
            }

            // Rule 3: Valid target statuses from housekeeping are ONLY Available or Cleaning
            if (! in_array($targetStatus, [RoomStatus::Available, RoomStatus::Cleaning], true)) {
                throw ValidationException::withMessages([
                    'status' => "Housekeeping can only transition rooms to 'Available' (clean & inspected) or 'Cleaning' (in progress).",
                ]);
            }

            // Rule 4: If target is Available, current status MUST be Cleaning (cannot change reserved, occupied, or maintenance)
            if ($targetStatus === RoomStatus::Available && $currentStatus !== RoomStatus::Cleaning) {
                throw ValidationException::withMessages([
                    'status' => 'Only rooms currently in Cleaning status can be marked as Available.',
                ]);
            }

            // Rule 5: If target is Cleaning, allowed current statuses are Available (routine turnover/touch-up) or Cleaning
            if ($targetStatus === RoomStatus::Cleaning && ! in_array($currentStatus, [RoomStatus::Available, RoomStatus::Cleaning], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Only available rooms can be requested for routine cleaning turnover.',
                ]);
            }

            // Update room status
            $room->update(['status' => $targetStatus]);
        });

        $message = $targetStatus === RoomStatus::Available
            ? "Room {$room->room_number} is clean, inspected, and ready for guests."
            : "Room {$room->room_number} is now marked for cleaning.";

        Inertia::flash('toast', ['type' => 'success', 'message' => __($message)]);

        return back();
    }
}
