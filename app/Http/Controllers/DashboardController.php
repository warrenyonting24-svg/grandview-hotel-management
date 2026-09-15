<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $role = $user->role;
        $isAdministrative = in_array($role, [UserRole::SuperAdmin, UserRole::Admin], true);
        $isCustomer = $role === UserRole::Customer;
        $today = now()->toDateString();

        if ($isCustomer) {
            $customerReservations = $user->reservations()
                ->with(['guest', 'room', 'payments']);

            $primaryReservation = (clone $customerReservations)
                ->where('status', ReservationStatus::CheckedIn)
                ->orderBy('check_in_date')
                ->orderBy('id')
                ->first();

            if (! $primaryReservation) {
                $primaryReservation = (clone $customerReservations)
                    ->whereIn('status', [ReservationStatus::Pending, ReservationStatus::Confirmed])
                    ->whereDate('check_out_date', '>=', $today)
                    ->orderBy('check_in_date')
                    ->orderBy('id')
                    ->first();
            }

            $primaryReservation?->append(['total_paid', 'remaining_balance']);

            $recentReservations = $user->reservations()
                ->with('room')
                ->latest('check_in_date')
                ->latest('id')
                ->take(5)
                ->get();

            return Inertia::render('dashboard', [
                'isAccountant' => false,
                'isCustomer' => true,
                'showAdministrativeData' => false,
                'userRole' => $role->value,
                'customerName' => $user->name,
                'primaryReservation' => $primaryReservation,
                'recentReservations' => $recentReservations,
            ]);
        }

        $totalRooms = Room::count();
        $activeRoomStatusCounts = Room::query()
            ->where('is_active', true)
            ->select('status', DB::raw('count(*) as aggregate'))
            ->groupBy('status')
            ->pluck('aggregate', 'status');
        $availableRooms = (int) ($activeRoomStatusCounts->get(RoomStatus::Available->value) ?? 0);
        $occupiedRooms = (int) ($activeRoomStatusCounts->get(RoomStatus::Occupied->value) ?? 0);
        $reservedRooms = (int) ($activeRoomStatusCounts->get(RoomStatus::Reserved->value) ?? 0);
        $cleaningRooms = (int) ($activeRoomStatusCounts->get(RoomStatus::Cleaning->value) ?? 0);
        $maintenanceRooms = (int) ($activeRoomStatusCounts->get(RoomStatus::Maintenance->value) ?? 0);
        $inactiveRooms = Room::where('is_active', false)->count();

        $todayArrivals = Reservation::with(['guest', 'room'])
            ->whereDate('check_in_date', $today)
            ->whereIn('status', [ReservationStatus::Pending, ReservationStatus::Confirmed])
            ->orderBy('id')
            ->get();

        $todayDepartures = Reservation::with(['guest', 'room'])
            ->whereDate('check_out_date', $today)
            ->where('status', ReservationStatus::CheckedIn)
            ->orderBy('id')
            ->get();

        $currentStays = Reservation::with(['guest', 'room'])
            ->where('status', ReservationStatus::CheckedIn)
            ->whereDate('check_in_date', '<=', $today)
            ->where(function ($query) use ($today): void {
                $query->whereDate('check_out_date', '>', $today)
                    ->orWhereDate('check_out_date', $today);
            })
            ->orderBy('room_id')
            ->orderBy('id')
            ->get();

        $recentReservations = Reservation::with(['guest', 'room'])
            ->latest()
            ->take(5)
            ->get();

        $todayPaymentsTotal = (float) Payment::whereDate('payment_date', $today)
            ->where('status', PaymentStatus::Paid)
            ->sum('amount');

        $recentPayments = Payment::with(['reservation.guest', 'reservation.room'])
            ->where('status', PaymentStatus::Paid)
            ->latest()
            ->take(5)
            ->get();

        return Inertia::render('dashboard', [
            'stats' => [
                'total_rooms' => $totalRooms,
                'available_rooms' => $availableRooms,
                'occupied_rooms' => $occupiedRooms,
                'reserved_rooms' => $reservedRooms,
                'cleaning_rooms' => $cleaningRooms,
                'maintenance_rooms' => $maintenanceRooms,
                'inactive_rooms' => $inactiveRooms,
                'today_arrivals_count' => $todayArrivals->count(),
                'today_departures_count' => $todayDepartures->count(),
                'current_stays_count' => $currentStays->count(),
                'today_payments_total' => $todayPaymentsTotal,
            ],
            'roomOverview' => [
                'available' => $availableRooms,
                'occupied' => $occupiedRooms,
                'reserved' => $reservedRooms,
                'cleaning' => $cleaningRooms,
                'maintenance' => $maintenanceRooms,
                'inactive' => $inactiveRooms,
                'total' => $totalRooms,
            ],
            'todayArrivals' => $todayArrivals,
            'todayDepartures' => $todayDepartures,
            'currentStays' => $currentStays,
            'recentReservations' => $recentReservations,
            'recentPayments' => $recentPayments,
            'isAccountant' => false,
            'isCustomer' => $isCustomer,
            'showAdministrativeData' => $isAdministrative,
            'userRole' => $role->value,
        ]);
    }
}
