<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\ExcelExportService;
use App\Services\ReportingService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportsController extends Controller
{
    public function __construct(
        protected ReportingService $reportingService
    ) {}

    public function index(Request $request): Response|StreamedResponse
    {
        $validated = $request->validate([
            'from_date' => ['nullable', 'date'],
            'to_date' => ['nullable', 'date', 'after_or_equal:from_date'],
            'preset' => ['nullable', 'string', 'in:today,yesterday,this_week,this_month,last_month,custom'],
            'export' => ['nullable', 'string', 'in:csv'],
        ]);

        $dateRange = $this->reportingService->resolveDateRange(
            $validated['from_date'] ?? null,
            $validated['to_date'] ?? null,
            $validated['preset'] ?? null
        );

        $fromDate = $dateRange['from_date'];
        $toDate = $dateRange['to_date'];
        $preset = $dateRange['preset'];

        $user = $request->user();
        abort_unless($user?->can('reports.view'), 403);

        $role = $user?->role;
        $canViewFinancials = $user?->can('reports.financial') ?? false;

        // Operational PMS Metrics from Server-Side Reporting Service
        $performanceSummary = $this->reportingService->getPerformanceSummary($fromDate, $toDate);
        $occupancyReport = $this->reportingService->getOccupancyAndRoomNights($fromDate, $toDate);
        $revenueReport = $canViewFinancials ? $this->reportingService->getRevenueReport($fromDate, $toDate) : null;
        $roomTypePerformance = $this->reportingService->getRoomTypePerformance($fromDate, $toDate);
        $arrivalsDeparturesReport = $this->reportingService->getArrivalsAndDepartures($fromDate, $toDate);
        $paymentReport = $canViewFinancials ? $this->reportingService->getPaymentsAndBalances($fromDate, $toDate) : null;

        // CSV Export handling
        if (($validated['export'] ?? null) === 'csv') {
            return $this->exportCsv($fromDate, $toDate, $performanceSummary, $occupancyReport, $revenueReport, $roomTypePerformance);
        }

        // Backward-Compatible Reservation Summary
        $reservationsQuery = Reservation::query()
            ->where('check_in_date', '<=', $toDate)
            ->where('check_out_date', '>=', $fromDate);

        $reservationSummary = [
            'total' => (clone $reservationsQuery)->count(),
            'confirmed' => (clone $reservationsQuery)->where('status', ReservationStatus::Confirmed)->count(),
            'pending' => (clone $reservationsQuery)->where('status', ReservationStatus::Pending)->count(),
            'checked_in' => (clone $reservationsQuery)->where('status', ReservationStatus::CheckedIn)->count(),
            'checked_out' => (clone $reservationsQuery)->where('status', ReservationStatus::CheckedOut)->count(),
            'cancelled' => (clone $reservationsQuery)->where('status', ReservationStatus::Cancelled)->count(),
        ];

        // Backward-Compatible Room Summary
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

        // Backward-Compatible Financial Summary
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
                'preset' => $preset,
            ],
            'reservationSummary' => $reservationSummary,
            'roomSummary' => $roomSummary,
            'financialSummary' => $financialSummary,
            'recentReservations' => $recentReservations,
            'recentPayments' => $recentPayments,
            'performanceSummary' => $performanceSummary,
            'occupancyReport' => $occupancyReport,
            'revenueReport' => $revenueReport,
            'roomTypePerformance' => $roomTypePerformance,
            'arrivalsDeparturesReport' => $arrivalsDeparturesReport,
            'paymentReport' => $paymentReport,
            'canViewFinancials' => $canViewFinancials,
            'userRole' => $role?->value,
        ]);
    }

    /**
     * @param  array<string, mixed>  $performance
     * @param  array<string, mixed>  $occupancy
     * @param  array<string, mixed>|null  $revenue
     * @param  list<array<string, mixed>>  $roomTypes
     */
    protected function exportCsv(
        string $fromDate,
        string $toDate,
        array $performance,
        array $occupancy,
        ?array $revenue,
        array $roomTypes
    ): StreamedResponse {
        $filename = "grandview-report-{$fromDate}-to-{$toDate}.csv";

        return response()->streamDownload(function () use ($fromDate, $toDate, $performance, $occupancy, $roomTypes): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            fputcsv($handle, ['Grandview Hotel & Suites - PMS Operational Report']);
            fputcsv($handle, ['Period', "{$fromDate} to {$toDate}"]);
            fputcsv($handle, []);

            fputcsv($handle, ['PERFORMANCE SUMMARY']);
            fputcsv($handle, ['Metric', 'Value']);
            fputcsv($handle, ['Available Room Nights', (string) $performance['available_room_nights']]);
            fputcsv($handle, ['Occupied Room Nights', (string) $performance['occupied_room_nights']]);
            fputcsv($handle, ['Vacant Room Nights', (string) $performance['vacant_room_nights']]);
            fputcsv($handle, ['Occupancy Rate (%)', number_format((float) $performance['occupancy_rate'], 2).'%']);
            fputcsv($handle, ['Accommodation Revenue (PHP)', number_format((float) $performance['accommodation_revenue'], 2)]);
            fputcsv($handle, ['Incidental Revenue (PHP)', number_format((float) $performance['incidental_revenue'], 2)]);
            fputcsv($handle, ['Total Revenue (PHP)', number_format((float) $performance['total_revenue'], 2)]);
            fputcsv($handle, ['Average Daily Rate - ADR (PHP)', number_format((float) $performance['adr'], 2)]);
            fputcsv($handle, ['RevPAR (PHP)', number_format((float) $performance['revpar'], 2)]);
            fputcsv($handle, ['Payments Collected (PHP)', number_format((float) $performance['payments_collected'], 2)]);
            fputcsv($handle, ['Outstanding Balances (PHP)', number_format((float) $performance['outstanding_balances'], 2)]);
            fputcsv($handle, []);

            fputcsv($handle, ['ROOM TYPE PERFORMANCE']);
            fputcsv($handle, ['Room Type', 'Active Rooms', 'Available Nights', 'Occupied Nights', 'Occupancy %', 'Accommodation Rev (PHP)', 'ADR (PHP)', 'RevPAR (PHP)']);
            foreach ($roomTypes as $rt) {
                fputcsv($handle, [
                    $rt['room_type'],
                    (string) $rt['room_count'],
                    (string) $rt['available_room_nights'],
                    (string) $rt['occupied_room_nights'],
                    number_format((float) $rt['occupancy_rate'], 2).'%',
                    number_format((float) $rt['accommodation_revenue'], 2),
                    number_format((float) $rt['adr'], 2),
                    number_format((float) $rt['revpar'], 2),
                ]);
            }
            fputcsv($handle, []);

            fputcsv($handle, ['DAILY OCCUPANCY BREAKDOWN']);
            fputcsv($handle, ['Date', 'Available Rooms', 'Occupied Rooms', 'Vacant Rooms', 'Occupancy %', 'Revenue (PHP)', 'ADR (PHP)', 'RevPAR (PHP)']);
            foreach ($occupancy['daily_breakdown'] as $day) {
                fputcsv($handle, [
                    $day['date'],
                    (string) $day['available_rooms'],
                    (string) $day['occupied_rooms'],
                    (string) $day['vacant_rooms'],
                    number_format((float) $day['occupancy_rate'], 2).'%',
                    number_format((float) $day['accommodation_revenue'], 2),
                    number_format((float) $day['adr'], 2),
                    number_format((float) $day['revpar'], 2),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Display the payment verifications report.
     */
    public function verifications(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->can('reports.view'), 403);

        $filters = $request->only([
            'search',
            'status',
            'payment_method',
            'verifier_id',
            'start_date',
            'end_date',
        ]);

        $query = PaymentVerification::query()
            ->with([
                'payment',
                'reservation.guest',
                'reservation.customer',
                'verifiedBy:id,name',
            ])
            ->latest('id');

        $query->filterStatus($filters['status'] ?? null);
        $query->filterMethod($filters['payment_method'] ?? null);
        $query->filterVerifier($filters['verifier_id'] ?? null);
        $query->filterDateRange($filters['start_date'] ?? null, $filters['end_date'] ?? null);
        $query->search($filters['search'] ?? null);

        // Compute dataset totals based on active filters
        $allMatching = (clone $query)->get();

        $totals = [
            'total_count' => $allMatching->count(),
            'total_amount' => (float) $allMatching->sum(fn ($v) => (float) ($v->payment?->amount ?? 0)),
            'verified_count' => $allMatching->where('status', 'verified')->count(),
            'verified_amount' => (float) $allMatching->where('status', 'verified')->sum(fn ($v) => (float) ($v->payment?->amount ?? 0)),
            'pending_count' => $allMatching->where('status', 'pending')->count(),
            'pending_amount' => (float) $allMatching->where('status', 'pending')->sum(fn ($v) => (float) ($v->payment?->amount ?? 0)),
            'rejected_count' => $allMatching->where('status', 'rejected')->count(),
            'rejected_amount' => (float) $allMatching->where('status', 'rejected')->sum(fn ($v) => (float) ($v->payment?->amount ?? 0)),
        ];

        $verifications = $query->paginate(20)->withQueryString();

        $verifiers = User::query()
            ->whereHas('paymentVerifications')
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('reports/verifications', [
            'verifications' => $verifications,
            'filters' => $filters,
            'totals' => $totals,
            'paymentMethods' => PaymentMethod::cases(),
            'verifiers' => $verifiers,
        ]);
    }

    /**
     * Export the filtered payment verifications report to an Excel .xlsx file.
     */
    public function exportVerificationsExcel(Request $request, ExcelExportService $excelService)
    {
        $user = $request->user();
        abort_unless($user?->can('reports.view'), 403);

        $filters = $request->only([
            'search',
            'status',
            'payment_method',
            'verifier_id',
            'start_date',
            'end_date',
        ]);

        $query = PaymentVerification::query()
            ->with([
                'payment',
                'reservation.guest',
                'reservation.customer',
                'verifiedBy:id,name',
            ])
            ->latest('id');

        $query->filterStatus($filters['status'] ?? null);
        $query->filterMethod($filters['payment_method'] ?? null);
        $query->filterVerifier($filters['verifier_id'] ?? null);
        $query->filterDateRange($filters['start_date'] ?? null, $filters['end_date'] ?? null);
        $query->search($filters['search'] ?? null);

        $records = $query->get();

        $headers = [
            'Verification ID',
            'Booking ID',
            'Customer',
            'Payment Method',
            'Amount',
            'Payment Reference',
            'Payment Date',
            'Verification Status',
            'Verified By',
            'Verification Date',
            'Notes',
        ];

        $rows = [];
        foreach ($records as $v) {
            $customerName = $v->reservation?->guest?->full_name
                ?? $v->reservation?->customer?->name
                ?? 'N/A';

            $rows[] = [
                sprintf('VER-%05d', $v->id),
                $v->reservation?->reservation_number ?? sprintf('RES-%05d', $v->reservation_id),
                $customerName,
                $v->payment?->payment_method?->label() ?? 'N/A',
                (float) ($v->payment?->amount ?? 0),
                $v->payment?->reference_number ?? '—',
                $v->payment?->payment_date?->format('Y-m-d') ?? '—',
                ucfirst($v->status),
                $v->verifiedBy?->name ?? '—',
                $v->verified_at?->format('Y-m-d H:i') ?? '—',
                $v->rejection_reason ?? $v->notes ?? $v->payment?->notes ?? '—',
            ];
        }

        $xlsxContent = $excelService->generateXlsx($headers, $rows, 'Verifications');

        $filename = 'grandview-payment-verifications-'.now()->format('Y-m-d').'.xlsx';

        return response($xlsxContent, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'max-age=0',
        ]);
    }
}
