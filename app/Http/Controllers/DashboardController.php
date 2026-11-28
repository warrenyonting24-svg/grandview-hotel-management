<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user->isCustomer()) {
            return to_route('customer.dashboard');
        }

        $today = Carbon::today()->toDateString();
        $nextWeek = Carbon::today()->addDays(7)->toDateString();

        $totalReservations = Reservation::count();
        $pendingReservations = Reservation::where('status', ReservationStatus::Pending)->count();
        $confirmedReservations = Reservation::where('status', ReservationStatus::Confirmed)->count();
        $cancelledReservations = Reservation::where('status', ReservationStatus::Cancelled)->count();
        $completedReservations = Reservation::where('status', ReservationStatus::Completed)->count();

        $activeRoomsCount = Room::where('is_active', true)->count();
        $maintenanceRoomsCount = Room::where('is_active', true)->where('status', RoomStatus::Maintenance)->count();

        // Occupied rooms today = distinct active available rooms with a confirmed reservation covering today
        $occupiedRoomIdsToday = Reservation::query()
            ->where('status', ReservationStatus::Confirmed)
            ->whereDate('check_in_date', '<=', $today)
            ->whereDate('check_out_date', '>', $today)
            ->distinct()
            ->pluck('room_id');

        $occupiedRoomsCount = Room::query()
            ->where('is_active', true)
            ->where('status', RoomStatus::Available)
            ->whereIn('id', $occupiedRoomIdsToday)
            ->count();

        $availableRoomsCount = max(0, $activeRoomsCount - $maintenanceRoomsCount - $occupiedRoomsCount);

        $bookedRevenue = (float) Reservation::query()
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Completed])
            ->sum('total_amount');

        $collectedRevenue = (float) Payment::query()
            ->where('status', PaymentStatus::Paid)
            ->sum('amount');

        $pendingVerificationsCount = PaymentVerification::where('status', 'pending')->count();

        $recentReservations = Reservation::with(['guest', 'room'])
            ->latest('id')
            ->take(8)
            ->get();

        $upcomingCheckIns = Reservation::with(['guest', 'room'])
            ->where('status', ReservationStatus::Confirmed)
            ->whereDate('check_in_date', '>=', $today)
            ->whereDate('check_in_date', '<=', $nextWeek)
            ->orderBy('check_in_date')
            ->take(8)
            ->get();

        $upcomingCheckOuts = Reservation::with(['guest', 'room'])
            ->where('status', ReservationStatus::Confirmed)
            ->whereDate('check_out_date', '>=', $today)
            ->whereDate('check_out_date', '<=', $nextWeek)
            ->orderBy('check_out_date')
            ->take(8)
            ->get();

        $todayArrivals = Reservation::with(['guest', 'room'])
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Pending])
            ->whereDate('check_in_date', $today)
            ->orderBy('id')
            ->take(8)
            ->get();

        $todayDepartures = Reservation::with(['guest', 'room'])
            ->where('status', ReservationStatus::Confirmed)
            ->whereDate('check_out_date', $today)
            ->orderBy('id')
            ->take(8)
            ->get();

        $currentStays = Reservation::with(['guest', 'room'])
            ->where('status', ReservationStatus::Confirmed)
            ->whereDate('check_in_date', '<=', $today)
            ->whereDate('check_out_date', '>', $today)
            ->orderBy('check_out_date')
            ->take(8)
            ->get();

        $todayPaymentsTotal = (float) Payment::query()
            ->where('status', PaymentStatus::Paid)
            ->whereDate('payment_date', $today)
            ->sum('amount');

        $recentPayments = Payment::with(['reservation.guest', 'reservation.room'])
            ->where('status', PaymentStatus::Paid)
            ->latest('id')
            ->take(5)
            ->get();

        $inactiveRoomsCount = Room::where('is_active', false)->count();
        $totalRoomsAll = Room::count();

        return Inertia::render('dashboard', [
            'stats' => [
                'total_reservations' => $totalReservations,
                'pending_reservations' => $pendingReservations,
                'confirmed_reservations' => $confirmedReservations,
                'cancelled_reservations' => $cancelledReservations,
                'completed_reservations' => $completedReservations,
                'total_rooms' => $activeRoomsCount,
                'available_rooms' => $availableRoomsCount,
                'occupied_rooms' => $occupiedRoomsCount,
                'maintenance_rooms' => $maintenanceRoomsCount,
                'inactive_rooms' => $inactiveRoomsCount,
                'today_arrivals_count' => $todayArrivals->count(),
                'today_departures_count' => $todayDepartures->count(),
                'current_stays_count' => $currentStays->count(),
                'today_payments_total' => $todayPaymentsTotal,
                'booked_revenue' => $bookedRevenue,
                'collected_revenue' => $collectedRevenue,
                'pending_verifications' => $pendingVerificationsCount,
            ],
            'roomOverview' => [
                'available' => $availableRoomsCount,
                'occupied' => $occupiedRoomsCount,
                'reserved' => $pendingReservations,
                'cleaning' => 0,
                'maintenance' => $maintenanceRoomsCount,
                'inactive' => $inactiveRoomsCount,
                'total' => $totalRoomsAll,
            ],
            'todayArrivals' => $todayArrivals,
            'todayDepartures' => $todayDepartures,
            'currentStays' => $currentStays,
            'recentReservations' => $recentReservations,
            'recentPayments' => $recentPayments,
            'upcomingCheckIns' => $upcomingCheckIns,
            'upcomingCheckOuts' => $upcomingCheckOuts,
            'isAccountant' => false,
            'isCustomer' => false,
            'canViewFinancials' => $user->can('reports.financial'),
            'userRole' => $user->role->value,
        ]);
    }
}
