<?php

namespace App\Http\Controllers;

use App\Models\Reservation;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CheckInOutController extends Controller
{
    public function index(Request $request): Response
    {
        $canManage = in_array($request->user()?->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::FrontDesk,
        ], true);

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
            'filters' => ['search' => $search],
        ]);
    }

    public function checkIn(Request $request, Reservation $reservation): RedirectResponse
    {
        if (! in_array($request->user()?->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::FrontDesk,
        ], true)) {
            abort(403);
        }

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
        if (! in_array($request->user()?->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::FrontDesk,
        ], true)) {
            abort(403);
        }

        DB::transaction(function () use ($reservation): void {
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

            $reservation->update([
                'status' => ReservationStatus::CheckedOut,
                'checked_out_at' => Carbon::now(),
            ]);

            if ($room->status === RoomStatus::Occupied) {
                $room->update(['status' => RoomStatus::Available]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest checked out successfully.')]);

        return back();
    }
}
