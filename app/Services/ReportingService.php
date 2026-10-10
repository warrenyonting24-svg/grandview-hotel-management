<?php

namespace App\Services;

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\FolioCharge;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomType;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;

class ReportingService
{
    /**
     * Resolve and validate date range from inputs and preset.
     *
     * @return array{from_date: string, to_date: string, preset: string, days_count: int}
     */
    public function resolveDateRange(?string $fromDate, ?string $toDate, ?string $preset = null): array
    {
        $today = Carbon::today();

        if ($preset && in_array($preset, ['today', 'yesterday', 'this_week', 'this_month', 'last_month'], true)) {
            match ($preset) {
                'today' => [$from, $to] = [$today->toDateString(), $today->toDateString()],
                'yesterday' => [$from, $to] = [$today->copy()->subDay()->toDateString(), $today->copy()->subDay()->toDateString()],
                'this_week' => [$from, $to] = [$today->copy()->startOfWeek()->toDateString(), $today->copy()->endOfWeek()->toDateString()],
                'this_month' => [$from, $to] = [$today->copy()->startOfMonth()->toDateString(), $today->copy()->endOfMonth()->toDateString()],
                'last_month' => [$from, $to] = [$today->copy()->subMonth()->startOfMonth()->toDateString(), $today->copy()->subMonth()->endOfMonth()->toDateString()],
            };
        } else {
            $from = $fromDate ?? $today->copy()->startOfMonth()->toDateString();
            $to = $toDate ?? $today->copy()->endOfMonth()->toDateString();

            // Auto-detect standard preset matching
            if ($from === $today->toDateString() && $to === $today->toDateString()) {
                $preset = 'today';
            } elseif ($from === $today->copy()->subDay()->toDateString() && $to === $today->copy()->subDay()->toDateString()) {
                $preset = 'yesterday';
            } elseif ($from === $today->copy()->startOfWeek()->toDateString() && $to === $today->copy()->endOfWeek()->toDateString()) {
                $preset = 'this_week';
            } elseif ($from === $today->copy()->startOfMonth()->toDateString() && $to === $today->copy()->endOfMonth()->toDateString()) {
                $preset = 'this_month';
            } elseif ($from === $today->copy()->subMonth()->startOfMonth()->toDateString() && $to === $today->copy()->subMonth()->endOfMonth()->toDateString()) {
                $preset = 'last_month';
            } else {
                $preset = 'custom';
            }
        }

        $fromCarbon = Carbon::parse($from)->startOfDay();
        $toCarbon = Carbon::parse($to)->startOfDay();

        if ($fromCarbon->gt($toCarbon)) {
            $toCarbon = $fromCarbon->copy();
            $to = $from;
        }

        // Limit range to max 366 days for query performance
        if ($fromCarbon->diffInDays($toCarbon) > 366) {
            $toCarbon = $fromCarbon->copy()->addDays(366);
            $to = $toCarbon->toDateString();
        }

        $period = CarbonPeriod::create($fromCarbon, $toCarbon);
        $daysCount = count($period);

        return [
            'from_date' => $from,
            'to_date' => $to,
            'preset' => $preset ?? 'custom',
            'days_count' => $daysCount,
        ];
    }

    /**
     * Compute full PMS performance summary.
     *
     * @return array<string, mixed>
     */
    public function getPerformanceSummary(string $fromDate, string $toDate): array
    {
        $occupancyData = $this->getOccupancyAndRoomNights($fromDate, $toDate);
        $revenueData = $this->getRevenueReport($fromDate, $toDate);
        $paymentData = $this->getPaymentsAndBalances($fromDate, $toDate);

        return [
            'available_room_nights' => $occupancyData['available_room_nights'],
            'occupied_room_nights' => $occupancyData['occupied_room_nights'],
            'vacant_room_nights' => $occupancyData['vacant_room_nights'],
            'occupancy_rate' => $occupancyData['occupancy_rate'],
            'accommodation_revenue' => $occupancyData['accommodation_revenue'],
            'adr' => $occupancyData['adr'],
            'revpar' => $occupancyData['revpar'],
            'incidental_revenue' => $revenueData['incidental_revenue'],
            'total_revenue' => (float) bcadd(
                (string) $occupancyData['accommodation_revenue'],
                (string) $revenueData['incidental_revenue'],
                2
            ),
            'payments_collected' => $paymentData['total_collected'],
            'outstanding_balances' => $paymentData['outstanding_balances_total'],
        ];
    }

    /**
     * Compute historical occupancy and room-nights based on reservation stays overlapping each date.
     *
     * @return array<string, mixed>
     */
    public function getOccupancyAndRoomNights(string $fromDate, string $toDate): array
    {
        $fromCarbon = Carbon::parse($fromDate)->startOfDay();
        $toCarbon = Carbon::parse($toDate)->startOfDay();
        $period = CarbonPeriod::create($fromCarbon, $toCarbon);
        $daysCount = count($period);

        $activeRooms = Room::query()
            ->where('is_active', true)
            ->get(['id', 'room_number', 'room_type', 'status', 'is_active', 'price_per_night']);

        $totalRooms = Room::count();
        $activeRoomsCount = $activeRooms->count();
        $inactiveRoomsCount = $totalRooms - $activeRoomsCount;
        $availableRoomNights = $activeRoomsCount * $daysCount;

        // Query eligible historical reservations (actual checked-in or checked-out stays)
        // Exclude cancelled, no-show, and future un-checked-in reservations
        /** @var Collection<int, Reservation> $eligibleStays */
        $eligibleStays = Reservation::query()
            ->whereIn('status', [ReservationStatus::CheckedIn, ReservationStatus::CheckedOut])
            ->whereDate('check_in_date', '<=', $toDate)
            ->whereDate('check_out_date', '>', $fromDate)
            ->whereHas('room', fn ($q) => $q->where('is_active', true))
            ->with(['room:id,room_number,room_type,is_active,price_per_night'])
            ->get(['id', 'room_id', 'status', 'check_in_date', 'check_out_date', 'price_per_night', 'total_amount']);

        $totalOccupiedRoomNights = 0;
        $totalPeriodAccommodationRev = '0.00';
        $dailyBreakdown = [];

        foreach ($period as $currentDate) {
            $dateStr = $currentDate->toDateString();

            // Overnight stay condition: check_in_date <= date < check_out_date
            // Checkout date itself is NOT an occupied night
            $staysOnDate = $eligibleStays->filter(function (Reservation $res) use ($dateStr): bool {
                $checkIn = $res->check_in_date->toDateString();
                $checkOut = $res->check_out_date->toDateString();

                return $checkIn <= $dateStr && $checkOut > $dateStr;
            });

            // Prevent double-counting room if overlapping records ever exist
            $uniqueRoomStays = $staysOnDate->unique('room_id');
            $occupiedCount = $uniqueRoomStays->count();
            $totalOccupiedRoomNights += $occupiedCount;

            $dailyRev = '0.00';
            foreach ($uniqueRoomStays as $stay) {
                $nightRate = $stay->price_per_night !== null
                    ? (string) $stay->price_per_night
                    : ($stay->room?->price_per_night ? (string) $stay->room->price_per_night : '0.00');

                $dailyRev = bcadd($dailyRev, $nightRate, 2);
            }

            $totalPeriodAccommodationRev = bcadd($totalPeriodAccommodationRev, $dailyRev, 2);

            $dailyOccupancy = $activeRoomsCount > 0
                ? round(($occupiedCount / $activeRoomsCount) * 100, 2)
                : 0.0;

            $dailyAdr = $occupiedCount > 0
                ? (float) bcdiv($dailyRev, (string) $occupiedCount, 2)
                : 0.0;

            $dailyRevpar = $activeRoomsCount > 0
                ? (float) bcdiv($dailyRev, (string) $activeRoomsCount, 2)
                : 0.0;

            $dailyBreakdown[] = [
                'date' => $dateStr,
                'available_rooms' => $activeRoomsCount,
                'occupied_rooms' => $occupiedCount,
                'vacant_rooms' => max(0, $activeRoomsCount - $occupiedCount),
                'occupancy_rate' => $dailyOccupancy,
                'accommodation_revenue' => (float) $dailyRev,
                'adr' => $dailyAdr,
                'revpar' => $dailyRevpar,
            ];
        }

        $overallOccupancyRate = $availableRoomNights > 0
            ? round(($totalOccupiedRoomNights / $availableRoomNights) * 100, 2)
            : 0.0;

        $overallAdr = $totalOccupiedRoomNights > 0
            ? (float) bcdiv($totalPeriodAccommodationRev, (string) $totalOccupiedRoomNights, 2)
            : 0.0;

        $overallRevpar = $availableRoomNights > 0
            ? (float) bcdiv($totalPeriodAccommodationRev, (string) $availableRoomNights, 2)
            : 0.0;

        return [
            'available_room_nights' => $availableRoomNights,
            'occupied_room_nights' => $totalOccupiedRoomNights,
            'vacant_room_nights' => max(0, $availableRoomNights - $totalOccupiedRoomNights),
            'occupancy_rate' => $overallOccupancyRate,
            'accommodation_revenue' => (float) $totalPeriodAccommodationRev,
            'adr' => $overallAdr,
            'revpar' => $overallRevpar,
            'total_rooms' => $totalRooms,
            'active_rooms' => $activeRoomsCount,
            'inactive_rooms' => $inactiveRoomsCount,
            'days_count' => $daysCount,
            'daily_breakdown' => $dailyBreakdown,
        ];
    }

    /**
     * Compute revenue breakdown from the authoritative FolioCharge source.
     *
     * @return array<string, mixed>
     */
    public function getRevenueReport(string $fromDate, string $toDate): array
    {
        $startDateTime = Carbon::parse($fromDate)->startOfDay();
        $endDateTime = Carbon::parse($toDate)->endOfDay();

        /** @var Collection<int, FolioCharge> $activeCharges */
        $activeCharges = FolioCharge::query()
            ->where('status', FolioChargeStatus::Active)
            ->whereBetween('charge_date', [$startDateTime, $endDateTime])
            ->with(['reservation.room'])
            ->get();

        /** @var Collection<int, FolioCharge> $voidedCharges */
        $voidedCharges = FolioCharge::query()
            ->where('status', FolioChargeStatus::Voided)
            ->whereBetween('charge_date', [$startDateTime, $endDateTime])
            ->get();

        $categoryBreakdown = [];
        $totalAccommodation = '0.00';
        $totalIncidental = '0.00';

        foreach (FolioChargeCategory::cases() as $category) {
            $catCharges = $activeCharges->where('charge_category', $category);
            $catTotal = '0.00';
            foreach ($catCharges as $charge) {
                $catTotal = bcadd($catTotal, (string) $charge->total_amount, 2);
            }

            if ($category === FolioChargeCategory::Room) {
                $totalAccommodation = bcadd($totalAccommodation, $catTotal, 2);
            } else {
                $totalIncidental = bcadd($totalIncidental, $catTotal, 2);
            }

            $categoryBreakdown[$category->value] = [
                'category' => $category->value,
                'label' => $category->label(),
                'count' => $catCharges->count(),
                'total_amount' => (float) $catTotal,
            ];
        }

        // Accommodation revenue by room type
        $roomTypeAccommodation = [];
        $roomCharges = $activeCharges->where('charge_category', FolioChargeCategory::Room);
        foreach ($roomCharges as $rc) {
            $rawType = $rc->reservation?->room?->room_type;
            $type = $rawType instanceof RoomType ? $rawType->value : (is_string($rawType) ? $rawType : 'standard');
            if (! isset($roomTypeAccommodation[$type])) {
                $roomTypeAccommodation[$type] = [
                    'room_type' => $type,
                    'count' => 0,
                    'total_amount' => '0.00',
                ];
            }
            $roomTypeAccommodation[$type]['count']++;
            $roomTypeAccommodation[$type]['total_amount'] = bcadd($roomTypeAccommodation[$type]['total_amount'], (string) $rc->total_amount, 2);
        }

        $byRoomType = array_map(function ($item) {
            return [
                'room_type' => $item['room_type'],
                'count' => $item['count'],
                'total_amount' => (float) $item['total_amount'],
            ];
        }, array_values($roomTypeAccommodation));

        $voidedTotal = '0.00';
        foreach ($voidedCharges as $vc) {
            $voidedTotal = bcadd($voidedTotal, (string) $vc->total_amount, 2);
        }

        return [
            'accommodation_revenue' => (float) $totalAccommodation,
            'incidental_revenue' => (float) $totalIncidental,
            'total_revenue' => (float) bcadd($totalAccommodation, $totalIncidental, 2),
            'by_category' => array_values($categoryBreakdown),
            'by_room_type' => $byRoomType,
            'voided_charges_count' => $voidedCharges->count(),
            'voided_charges_amount' => (float) $voidedTotal,
        ];
    }

    /**
     * Compute performance breakdown by room type.
     *
     * @return list<array<string, mixed>>
     */
    public function getRoomTypePerformance(string $fromDate, string $toDate): array
    {
        $fromCarbon = Carbon::parse($fromDate)->startOfDay();
        $toCarbon = Carbon::parse($toDate)->startOfDay();
        $period = CarbonPeriod::create($fromCarbon, $toCarbon);
        $daysCount = count($period);

        $activeRooms = Room::query()->where('is_active', true)->get();
        $groupedRooms = $activeRooms->groupBy(function (Room $room) {
            return $room->room_type instanceof RoomType ? $room->room_type->value : (string) $room->room_type;
        });

        /** @var Collection<int, Reservation> $eligibleStays */
        $eligibleStays = Reservation::query()
            ->whereIn('status', [ReservationStatus::CheckedIn, ReservationStatus::CheckedOut])
            ->whereDate('check_in_date', '<=', $toDate)
            ->whereDate('check_out_date', '>', $fromDate)
            ->whereHas('room', fn ($q) => $q->where('is_active', true))
            ->with(['room:id,room_number,room_type,is_active,price_per_night'])
            ->get();

        $performance = [];

        foreach ($groupedRooms as $roomType => $roomsOfType) {
            $roomCount = $roomsOfType->count();
            $availableNights = $roomCount * $daysCount;
            $roomIds = $roomsOfType->pluck('id')->all();

            $staysOfType = $eligibleStays->filter(fn (Reservation $r) => in_array($r->room_id, $roomIds, true));

            $occupiedNights = 0;
            $revenue = '0.00';

            foreach ($period as $d) {
                $dateStr = $d->toDateString();
                $staysOnDate = $staysOfType->filter(function (Reservation $res) use ($dateStr) {
                    $in = $res->check_in_date->toDateString();
                    $out = $res->check_out_date->toDateString();

                    return $in <= $dateStr && $out > $dateStr;
                })->unique('room_id');

                $occupiedNights += $staysOnDate->count();
                foreach ($staysOnDate as $stay) {
                    $rate = $stay->price_per_night !== null
                        ? (string) $stay->price_per_night
                        : ($stay->room?->price_per_night ? (string) $stay->room->price_per_night : '0.00');

                    $revenue = bcadd($revenue, $rate, 2);
                }
            }

            $occupancyRate = $availableNights > 0
                ? round(($occupiedNights / $availableNights) * 100, 2)
                : 0.0;

            $adr = $occupiedNights > 0
                ? (float) bcdiv($revenue, (string) $occupiedNights, 2)
                : 0.0;

            $revpar = $availableNights > 0
                ? (float) bcdiv($revenue, (string) $availableNights, 2)
                : 0.0;

            $performance[] = [
                'room_type' => $roomType,
                'room_count' => $roomCount,
                'available_room_nights' => $availableNights,
                'occupied_room_nights' => $occupiedNights,
                'vacant_room_nights' => max(0, $availableNights - $occupiedNights),
                'occupancy_rate' => $occupancyRate,
                'accommodation_revenue' => (float) $revenue,
                'adr' => $adr,
                'revpar' => $revpar,
            ];
        }

        usort($performance, fn ($a, $b) => strcmp($a['room_type'], $b['room_type']));

        return $performance;
    }

    /**
     * Compute payments, collections, payment methods, and outstanding balances.
     *
     * @return array<string, mixed>
     */
    public function getPaymentsAndBalances(string $fromDate, string $toDate): array
    {
        $payments = Payment::query()
            ->whereDate('payment_date', '>=', $fromDate)
            ->whereDate('payment_date', '<=', $toDate)
            ->with(['reservation.guest', 'reservation.room'])
            ->get();

        $paidPayments = $payments->where('status', PaymentStatus::Paid);
        $refundedPayments = $payments->where('status', PaymentStatus::Refunded);
        $voidedPayments = $payments->where('status', PaymentStatus::Voided);

        $totalCollected = '0.00';
        foreach ($paidPayments as $p) {
            $totalCollected = bcadd($totalCollected, (string) $p->amount, 2);
        }

        $refundedAmount = '0.00';
        foreach ($refundedPayments as $p) {
            $refundedAmount = bcadd($refundedAmount, (string) $p->amount, 2);
        }

        $voidedAmount = '0.00';
        foreach ($voidedPayments as $p) {
            $voidedAmount = bcadd($voidedAmount, (string) $p->amount, 2);
        }

        $netPayments = bccomp($totalCollected, $refundedAmount, 2) > 0
            ? bcsub($totalCollected, $refundedAmount, 2)
            : '0.00';

        // Payment method breakdown
        $methodBreakdown = [];
        foreach (PaymentMethod::cases() as $method) {
            $methodPayments = $paidPayments->where('payment_method', $method);
            $methodSum = '0.00';
            foreach ($methodPayments as $mp) {
                $methodSum = bcadd($methodSum, (string) $mp->amount, 2);
            }

            $methodBreakdown[$method->value] = [
                'method' => $method->value,
                'label' => $method->label(),
                'count' => $methodPayments->count(),
                'total_amount' => (float) $methodSum,
            ];
        }

        // Active reservation outstanding balances
        $activeReservations = Reservation::query()
            ->whereIn('status', [
                ReservationStatus::Confirmed,
                ReservationStatus::Pending,
                ReservationStatus::CheckedIn,
            ])
            ->with(['charges', 'payments'])
            ->get();

        $reservationsWithBalance = $activeReservations->filter(function (Reservation $r): bool {
            return bccomp((string) $r->remaining_balance, '0.00', 2) > 0;
        });

        $totalOutstanding = '0.00';
        foreach ($reservationsWithBalance as $res) {
            $totalOutstanding = bcadd($totalOutstanding, (string) $res->remaining_balance, 2);
        }

        $recentPayments = Payment::query()
            ->whereDate('payment_date', '>=', $fromDate)
            ->whereDate('payment_date', '<=', $toDate)
            ->with(['reservation.guest', 'reservation.room'])
            ->latest('payment_date')
            ->latest('id')
            ->take(10)
            ->get();

        return [
            'total_collected' => (float) $totalCollected,
            'payments_count' => $paidPayments->count(),
            'refunded_amount' => (float) $refundedAmount,
            'voided_amount' => (float) $voidedAmount,
            'net_payments' => (float) $netPayments,
            'by_payment_method' => array_values($methodBreakdown),
            'outstanding_balances_total' => (float) $totalOutstanding,
            'reservations_with_balance_count' => $reservationsWithBalance->count(),
            'recent_payments' => $recentPayments,
        ];
    }

    /**
     * Compute arrivals, departures, no-show, and cancellation reports.
     *
     * @return array<string, mixed>
     */
    public function getArrivalsAndDepartures(string $fromDate, string $toDate): array
    {
        $arrivals = Reservation::query()
            ->whereDate('check_in_date', '>=', $fromDate)
            ->whereDate('check_in_date', '<=', $toDate)
            ->whereIn('status', [
                ReservationStatus::Confirmed,
                ReservationStatus::Pending,
                ReservationStatus::CheckedIn,
                ReservationStatus::CheckedOut,
            ])
            ->with(['guest:id,first_name,last_name,phone,email', 'room:id,room_number,room_type'])
            ->orderBy('check_in_date')
            ->orderBy('room_id')
            ->get();

        $departures = Reservation::query()
            ->whereDate('check_out_date', '>=', $fromDate)
            ->whereDate('check_out_date', '<=', $toDate)
            ->whereIn('status', [
                ReservationStatus::CheckedIn,
                ReservationStatus::CheckedOut,
            ])
            ->with(['guest:id,first_name,last_name,phone,email', 'room:id,room_number,room_type', 'charges', 'payments'])
            ->orderBy('check_out_date')
            ->orderBy('room_id')
            ->get();
        $departures->each->append(['remaining_balance']);

        $noShowsCount = Reservation::query()
            ->where('status', ReservationStatus::NoShow)
            ->where(function ($q) use ($fromDate, $toDate) {
                $start = Carbon::parse($fromDate)->startOfDay();
                $end = Carbon::parse($toDate)->endOfDay();
                $q->whereBetween('no_show_at', [$start, $end])
                    ->orWhere(function ($q2) use ($fromDate, $toDate) {
                        $q2->whereDate('check_in_date', '>=', $fromDate)
                            ->whereDate('check_in_date', '<=', $toDate);
                    });
            })
            ->count();

        $cancellationsCount = Reservation::query()
            ->where('status', ReservationStatus::Cancelled)
            ->whereDate('check_in_date', '>=', $fromDate)
            ->whereDate('check_in_date', '<=', $toDate)
            ->count();

        return [
            'arrivals_count' => $arrivals->count(),
            'departures_count' => $departures->count(),
            'no_shows_count' => $noShowsCount,
            'cancellations_count' => $cancellationsCount,
            'arrivals_list' => $arrivals,
            'departures_list' => $departures,
        ];
    }
}
