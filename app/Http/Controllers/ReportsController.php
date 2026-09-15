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
use Inertia\Inertia;
use Inertia\Response;

class ReportsController extends Controller
{
    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'from_date' => ['nullable', 'date'],
            'to_date' => ['nullable', 'date', 'after_or_equal:from_date'],
        ]);

        $fromDate = $validated['from_date'] ?? now()->startOfMonth()->toDateString();
        $toDate = $validated['to_date'] ?? now()->endOfMonth()->toDateString();

        $user = $request->user();
        $role = $user?->role;

        $canViewFinancials = in_array($role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
        ], true);

        // Reservation Summary (Operational Stay Period)
        $reservationsQuery = Reservation::query()
            ->where('check_in_date', '<=', $toDate)
            ->where('check_out_date', '>=', $fromDate);

        $totalReservations = (clone $reservationsQuery)->count();
        $confirmedReservations = (clone $reservationsQuery)->where('status', ReservationStatus::Confirmed)->count();
        $pendingReservations = (clone $reservationsQuery)->where('status', ReservationStatus::Pending)->count();
        $checkedInReservations = (clone $reservationsQuery)->where('status', ReservationStatus::CheckedIn)->count();
        $checkedOutReservations = (clone $reservationsQuery)->where('status', ReservationStatus::CheckedOut)->count();
        $cancelledReservations = (clone $reservationsQuery)->where('status', ReservationStatus::Cancelled)->count();

        $reservationSummary = [
            'total' => $totalReservations,
            'confirmed' => $confirmedReservations,
            'pending' => $pendingReservations,
            'checked_in' => $checkedInReservations,
            'checked_out' => $checkedOutReservations,
            'cancelled' => $cancelledReservations,
        ];

        // Room / Occupancy Summary
        $totalRooms = Room::count();
        $totalActiveRooms = Room::where('is_active', true)->count();
        $availableRooms = Room::where('is_active', true)->where('status', RoomStatus::Available)->count();
        $occupiedRooms = Room::where('is_active', true)->where('status', RoomStatus::Occupied)->count();
        $maintenanceRooms = Room::where('is_active', true)->where('status', RoomStatus::Maintenance)->count();
        $inactiveRooms = Room::where('is_active', false)->count();

        $roomSummary = [
            'total' => $totalRooms,
            'total_active' => $totalActiveRooms,
            'available' => $availableRooms,
            'occupied' => $occupiedRooms,
            'maintenance' => $maintenanceRooms,
            'inactive' => $inactiveRooms,
        ];

        // Financial Summary (Only for Owner, Manager, Accountant)
        $financialSummary = null;
        $recentPayments = null;

        if ($canViewFinancials) {
            $paymentsQuery = Payment::query()
                ->whereBetween('payment_date', [$fromDate, $toDate]);

            $totalPaymentsCount = (clone $paymentsQuery)->count();
            $totalPaymentsAmount = (float) (clone $paymentsQuery)->sum('amount');
            $paidAmount = (float) (clone $paymentsQuery)->where('status', PaymentStatus::Paid)->sum('amount');
            $refundedAmount = (float) (clone $paymentsQuery)->where('status', PaymentStatus::Refunded)->sum('amount');
            $voidedAmount = (float) (clone $paymentsQuery)->where('status', PaymentStatus::Voided)->sum('amount');
            $netRevenue = max(0.0, round($paidAmount - $refundedAmount, 2));

            $financialSummary = [
                'total_payments' => $totalPaymentsCount,
                'total_amount' => $totalPaymentsAmount,
                'paid_amount' => $paidAmount,
                'refunded_amount' => $refundedAmount,
                'voided_amount' => $voidedAmount,
                'net_revenue' => $netRevenue,
            ];

            $recentPayments = (clone $paymentsQuery)
                ->with(['reservation.guest', 'reservation.room'])
                ->latest('payment_date')
                ->latest('id')
                ->take(10)
                ->get();
        }

        // Recent Reservations in selected date range
        $recentReservations = (clone $reservationsQuery)
            ->with(['guest', 'room'])
            ->latest('check_in_date')
            ->latest('id')
            ->take(10)
            ->get();

        return Inertia::render('reports/index', [
            'filters' => [
                'from_date' => $fromDate,
                'to_date' => $toDate,
            ],
            'reservationSummary' => $reservationSummary,
            'roomSummary' => $roomSummary,
            'financialSummary' => $financialSummary,
            'recentReservations' => $recentReservations,
            'recentPayments' => $recentPayments,
            'canViewFinancials' => $canViewFinancials,
            'userRole' => $role?->value,
        ]);
    }
}
