<?php

namespace App\Services;

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\FolioCharge;
use App\Models\NightAudit;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\NightAuditStatus;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class NightAuditService
{
    /**
     * Determine whether a night audit has already been run for the given date.
     */
    public function auditExistsForDate(string $auditDate): bool
    {
        return NightAudit::where('audit_date', $auditDate)->exists();
    }

    /**
     * Run the night audit for a given business date.
     *
     * This records an operational snapshot of the day. It does NOT post new room
     * charges (those are managed by the Reservation model's booted hooks) and does
     * NOT modify existing payments or folio records.
     *
     * @param  string  $auditDate  Y-m-d
     * @param  int|null  $userId  The user running the audit
     * @param  string|null  $notes  Optional operator notes
     *
     * @throws \RuntimeException if an audit already exists for this date
     */
    public function run(string $auditDate, ?int $userId = null, ?string $notes = null): NightAudit
    {
        if ($this->auditExistsForDate($auditDate)) {
            throw new \RuntimeException("A night audit has already been completed for {$auditDate}.");
        }

        $date = Carbon::parse($auditDate)->toDateString();

        return DB::transaction(function () use ($date, $userId, $notes): NightAudit {
            // --- Arrivals snapshot ---
            $arrivalsTotal = Reservation::whereDate('check_in_date', $date)
                ->whereIn('status', [
                    ReservationStatus::Confirmed,
                    ReservationStatus::Pending,
                    ReservationStatus::CheckedIn,
                    ReservationStatus::NoShow,
                ])
                ->count();

            $arrivalsCheckedIn = Reservation::whereDate('check_in_date', $date)
                ->where('status', ReservationStatus::CheckedIn)
                ->count();

            $arrivalsNoShow = Reservation::whereDate('check_in_date', $date)
                ->where('status', ReservationStatus::NoShow)
                ->count();

            // --- Departures snapshot ---
            $departuresTotal = Reservation::whereDate('check_out_date', $date)
                ->whereIn('status', [ReservationStatus::CheckedIn, ReservationStatus::CheckedOut])
                ->count();

            $departuresCheckedOut = Reservation::whereDate('check_out_date', $date)
                ->where('status', ReservationStatus::CheckedOut)
                ->count();

            $departuresPending = Reservation::whereDate('check_out_date', $date)
                ->where('status', ReservationStatus::CheckedIn)
                ->count();

            // --- In-house / overstays ---
            $inHouseTotal = Reservation::where('status', ReservationStatus::CheckedIn)->count();

            $overstaysCount = Reservation::where('status', ReservationStatus::CheckedIn)
                ->whereDate('check_out_date', '<', $date)
                ->count();

            // --- Room physical status snapshot ---
            $activeRooms = Room::where('is_active', true);
            $roomsOccupied = (clone $activeRooms)->where('status', RoomStatus::Occupied)->count();
            $roomsAvailable = (clone $activeRooms)->where('status', RoomStatus::Available)->count();
            $roomsCleaning = (clone $activeRooms)->where('status', RoomStatus::Cleaning)->count();
            $roomsMaintenance = (clone $activeRooms)->where('status', RoomStatus::Maintenance)->count();

            // --- Financial snapshot ---
            // Accommodation revenue: active Room charges on reservations covering audit date
            $reservationIdsCoveringDate = Reservation::whereIn('status', [
                ReservationStatus::CheckedIn,
                ReservationStatus::CheckedOut,
            ])
                ->whereDate('check_in_date', '<=', $date)
                ->whereDate('check_out_date', '>=', $date)
                ->pluck('id');

            $accommodationSum = FolioCharge::whereIn('reservation_id', $reservationIdsCoveringDate)
                ->where('charge_category', FolioChargeCategory::Room)
                ->where('status', FolioChargeStatus::Active)
                ->sum('total_amount');
            $accommodationRevenue = bcadd((string) ($accommodationSum ?? '0'), '0.00', 2);

            $incidentalSum = FolioCharge::whereIn('reservation_id', $reservationIdsCoveringDate)
                ->where('charge_category', '!=', FolioChargeCategory::Room)
                ->where('status', FolioChargeStatus::Active)
                ->sum('total_amount');
            $incidentalRevenue = bcadd((string) ($incidentalSum ?? '0'), '0.00', 2);

            $totalRevenue = bcadd($accommodationRevenue, $incidentalRevenue, 2);

            // Payments collected on this audit date
            $paymentsSum = Payment::whereDate('payment_date', $date)
                ->where('status', PaymentStatus::Paid)
                ->sum('amount');
            $paymentsCollected = bcadd((string) ($paymentsSum ?? '0'), '0.00', 2);

            // Outstanding balances: all checked-in reservations
            $checkedInIds = Reservation::where('status', ReservationStatus::CheckedIn)->pluck('id');
            $chargesSum = FolioCharge::whereIn('reservation_id', $checkedInIds)
                ->where('status', FolioChargeStatus::Active)
                ->sum('total_amount');
            $totalChargesInHouse = bcadd((string) ($chargesSum ?? '0'), '0.00', 2);

            $paidSum = Payment::whereIn('reservation_id', $checkedInIds)
                ->where('status', PaymentStatus::Paid)
                ->sum('amount');
            $totalPaidInHouse = bcadd((string) ($paidSum ?? '0'), '0.00', 2);

            $balanceDiff = bcsub($totalChargesInHouse, $totalPaidInHouse, 2);
            $outstandingBalances = bccomp($balanceDiff, '0.00', 2) >= 0 ? $balanceDiff : '0.00';

            $nightAudit = NightAudit::create([
                'audit_date' => $date,
                'status' => NightAuditStatus::Completed,
                'run_by_user_id' => $userId,
                'arrivals_total' => $arrivalsTotal,
                'arrivals_checked_in' => $arrivalsCheckedIn,
                'arrivals_no_show' => $arrivalsNoShow,
                'departures_total' => $departuresTotal,
                'departures_checked_out' => $departuresCheckedOut,
                'departures_pending' => $departuresPending,
                'in_house_total' => $inHouseTotal,
                'overstays_count' => $overstaysCount,
                'rooms_occupied' => $roomsOccupied,
                'rooms_available' => $roomsAvailable,
                'rooms_cleaning' => $roomsCleaning,
                'rooms_maintenance' => $roomsMaintenance,
                'accommodation_revenue' => $accommodationRevenue,
                'incidental_revenue' => $incidentalRevenue,
                'total_revenue' => $totalRevenue,
                'payments_collected' => $paymentsCollected,
                'outstanding_balances' => $outstandingBalances,
                'notes' => $notes,
                'completed_at' => Carbon::now(),
            ]);

            return $nightAudit;
        });
    }

    /**
     * Returns the date of the most recently completed audit, or null if none.
     */
    public function lastAuditDate(): ?string
    {
        /** @var NightAudit|null $last */
        $last = NightAudit::where('status', NightAuditStatus::Completed)
            ->orderByDesc('audit_date')
            ->first();

        return $last?->audit_date instanceof Carbon
            ? $last->audit_date->toDateString()
            : (is_string($last?->audit_date) ? $last->audit_date : null);
    }

    /**
     * Determine the next audit date (the day after the last completed audit).
     * Defaults to yesterday if no audit has ever run.
     */
    public function nextAuditDate(): string
    {
        $last = $this->lastAuditDate();

        if ($last === null) {
            return Carbon::yesterday()->toDateString();
        }

        $next = Carbon::parse($last)->addDay()->toDateString();
        $today = Carbon::today()->toDateString();

        // Do not suggest future dates
        return $next <= $today ? $next : $today;
    }
}
