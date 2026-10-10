<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\CashReconciliation;
use App\Models\Payment;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CashReconciliationController extends Controller
{
    /**
     * Display a listing of cash reconciliations, workspace period data, and summary metrics.
     */
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless($user?->can('cash.reconcile') || $user?->can('reports.financial'), 403);

        $filters = $request->validate([
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'status' => ['nullable', 'string', Rule::in([
                'all',
                'draft',
                'pending_review',
                'reconciled',
                'discrepancy',
                'balanced',
                'overage',
                'shortage',
                'reviewed',
                'closed',
            ])],
            'shift' => ['nullable', 'string', Rule::in(['all', 'morning', 'afternoon', 'night', 'daily'])],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $query = CashReconciliation::query()
            ->with([
                'recordedBy:id,name,email,role',
                'verifiedBy:id,name,email,role',
                'approvedBy:id,name,email,role',
                'auditLogs.user:id,name',
            ])
            ->filterDateRange($filters['start_date'] ?? null, $filters['end_date'] ?? null)
            ->filterStatus($filters['status'] ?? null)
            ->filterShift($filters['shift'] ?? null)
            ->search($filters['search'] ?? null)
            ->latest('reconciliation_date')
            ->latest('id');

        $reconciliations = $query->paginate(15)->withQueryString();

        $today = Carbon::today()->toDateString();

        // Database Summary Metrics
        $allReconciliations = CashReconciliation::query()->get();
        $pendingCount = $allReconciliations->whereIn('status', ['draft', 'pending_review', 'discrepancy'])->count();
        $completedCount = $allReconciliations->whereIn('status', ['reconciled', 'balanced', 'reviewed', 'closed'])->count();

        // Expected cash for today from verified/paid cash payments
        $todayExpectedCash = (float) Payment::query()
            ->where('payment_method', PaymentMethod::Cash)
            ->where('status', PaymentStatus::Paid)
            ->whereNull('reversed_at')
            ->whereDate('payment_date', $today)
            ->sum('amount');

        $todayCashCount = Payment::query()
            ->where('payment_method', PaymentMethod::Cash)
            ->where('status', PaymentStatus::Paid)
            ->whereNull('reversed_at')
            ->whereDate('payment_date', $today)
            ->count();

        // Actual cash counted across completed or today's reconciliations
        $todayActualCash = (float) $allReconciliations
            ->where('reconciliation_date', Carbon::parse($today))
            ->sum(fn ($r) => (float) $r->actual_cash_amount);

        // Cumulative cash variance (difference between actual and expected cash across non-draft reconciliations)
        $netCashVariance = (float) $allReconciliations
            ->whereNotIn('status', ['draft'])
            ->sum(fn ($r) => (float) $r->difference_amount);

        // Workspace initial period collections (default today and daily shift)
        $workspacePeriod = $this->calculatePeriodCollections($today, 'daily');

        return Inertia::render('finance/reconciliations/index', [
            'reconciliations' => $reconciliations,
            'filters' => [
                'start_date' => $filters['start_date'] ?? null,
                'end_date' => $filters['end_date'] ?? null,
                'status' => $filters['status'] ?? 'all',
                'shift' => $filters['shift'] ?? 'all',
                'search' => $filters['search'] ?? null,
            ],
            'workspace' => $workspacePeriod,
            'todaySummary' => [
                'date' => $today,
                'expected_cash' => $todayExpectedCash,
                'transactions_count' => $todayCashCount,
            ],
            'metrics' => [
                'expected_cash' => round($todayExpectedCash, 2),
                'actual_cash_counted' => round($todayActualCash, 2),
                'cash_variance' => round($netCashVariance, 2),
                'pending_reconciliations' => $pendingCount,
                'completed_reconciliations' => $completedCount,
                'total_records' => $allReconciliations->count(),
                'balanced_count' => $allReconciliations->whereIn('status', ['balanced', 'reconciled'])->count(),
                'discrepancy_count' => $allReconciliations->whereIn('status', ['overage', 'shortage', 'discrepancy'])->count(),
                'net_variance' => round($netCashVariance, 2),
            ],
            'can' => [
                'reconcile' => (bool) $user->can('cash.reconcile'),
                'review' => (bool) $user->can('cash.reconcile'),
                'approve' => (bool) ($user->hasRole(['super_admin', 'admin', 'manager']) || $user->can('roles.update')),
                'export' => (bool) ($user->can('reports.export') || $user->can('reports.financial') || $user->can('cash.reconcile')),
                'viewPayments' => (bool) $user->can('payment.view'),
            ],
        ]);
    }

    /**
     * Return transactions and collections summary for an interactive period/shift selection in the workspace.
     */
    public function periodData(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user?->can('cash.reconcile') || $user?->can('reports.financial'), 403);

        $validated = $request->validate([
            'date' => ['required', 'date'],
            'shift' => ['required', 'string', Rule::in(['morning', 'afternoon', 'night', 'daily'])],
        ]);

        $data = $this->calculatePeriodCollections($validated['date'], $validated['shift']);

        return response()->json($data);
    }

    /**
     * Record a new cash reconciliation, save draft, or submit for review.
     */
    public function store(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless($user?->can('cash.reconcile'), 403);

        $validated = $request->validate([
            'reconciliation_date' => ['required', 'date'],
            'shift' => ['required', 'string', Rule::in(['morning', 'afternoon', 'night', 'daily'])],
            'opening_cash_amount' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'actual_cash_amount' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'actual_card_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'actual_bank_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'discrepancy_reason' => ['nullable', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'action' => ['nullable', 'string', Rule::in(['save_draft', 'submit_review', 'finalize'])],
        ]);

        $reconciliationDate = Carbon::parse($validated['reconciliation_date'])->toDateString();
        $shift = $validated['shift'];
        $action = $validated['action'] ?? 'finalize';

        // Prevent duplicate finalized/review reconciliations for the exact same date and shift
        $existing = CashReconciliation::query()
            ->whereDate('reconciliation_date', $reconciliationDate)
            ->where('shift', $shift)
            ->first();

        if ($existing && $existing->status !== 'draft') {
            throw ValidationException::withMessages([
                'shift' => "A reconciliation record already exists for {$reconciliationDate} ({$shift} shift).",
            ]);
        }

        $openingFloat = round((float) $validated['opening_cash_amount'], 2);
        $actualCash = round((float) $validated['actual_cash_amount'], 2);
        $actualCard = round((float) ($validated['actual_card_amount'] ?? 0), 2);
        $actualBank = round((float) ($validated['actual_bank_amount'] ?? 0), 2);

        // Calculate expected collections from verified, unreversed payments for this date/shift
        $periodData = $this->calculatePeriodCollections($reconciliationDate, $shift, $existing?->id);
        $expectedCash = $periodData['cash_amount'];
        $expectedCard = $periodData['card_amount'];
        $expectedBank = $periodData['bank_amount'];

        // Variance = Actual amount - Expected amount
        // Expected drawer cash = opening drawer float + expected cash collections
        $totalExpectedDrawerCash = round($openingFloat + $expectedCash, 2);
        $cashVariance = round($actualCash - $totalExpectedDrawerCash, 2);

        // Determine workflow status
        $status = 'draft';
        if ($action === 'save_draft') {
            $status = 'draft';
        } elseif ($action === 'submit_review') {
            if (abs($cashVariance) <= 0.009) {
                $status = 'pending_review';
            } else {
                $reason = trim((string) ($validated['discrepancy_reason'] ?? ''));
                if (strlen($reason) < 5) {
                    throw ValidationException::withMessages([
                        'discrepancy_reason' => 'A cash variance of ₱'.number_format(abs($cashVariance), 2).' was detected. An explanation of at least 5 characters is required.',
                    ]);
                }
                $status = 'discrepancy';
            }
        } else {
            // finalize / default
            if (abs($cashVariance) <= 0.009) {
                $status = 'balanced';
            } else {
                $reason = trim((string) ($validated['discrepancy_reason'] ?? ''));
                if (strlen($reason) < 5) {
                    throw ValidationException::withMessages([
                        'discrepancy_reason' => 'A cash variance of ₱'.number_format(abs($cashVariance), 2).' was detected. An explanation of at least 5 characters is required.',
                    ]);
                }
                $status = $cashVariance > 0 ? 'overage' : 'shortage';
            }
        }

        $reconciliation = DB::transaction(function () use (
            $existing,
            $reconciliationDate,
            $shift,
            $user,
            $openingFloat,
            $expectedCash,
            $actualCash,
            $expectedCard,
            $actualCard,
            $expectedBank,
            $actualBank,
            $cashVariance,
            $status,
            $validated,
            $action,
            $periodData
        ): CashReconciliation {
            $referenceNumber = $existing?->reference_number ?: CashReconciliation::generateReference($reconciliationDate);

            $attributes = [
                'reference_number' => $referenceNumber,
                'reconciliation_date' => $reconciliationDate,
                'shift' => $shift,
                'recorded_by_user_id' => $user->id,
                'opening_cash_amount' => $openingFloat,
                'expected_cash_amount' => $expectedCash,
                'actual_cash_amount' => $actualCash,
                'expected_card_amount' => $expectedCard,
                'actual_card_amount' => $actualCard,
                'expected_bank_amount' => $expectedBank,
                'actual_bank_amount' => $actualBank,
                'difference_amount' => $cashVariance,
                'status' => $status,
                'discrepancy_reason' => $validated['discrepancy_reason'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'submitted_at' => ($action !== 'save_draft') ? now() : null,
                'closed_at' => ($status === 'reconciled') ? now() : null,
            ];

            if ($existing) {
                $existing->update($attributes);
                $record = $existing;
            } else {
                $record = CashReconciliation::create($attributes);
            }

            // Sync payment links to prevent double-counting across overlapping reconciliations
            $paymentPivotData = [];
            foreach ($periodData['raw_payments'] as $p) {
                $paymentPivotData[$p->id] = [
                    'payment_method' => $p->payment_method->value ?? (string) $p->payment_method,
                    'amount' => $p->amount,
                ];
            }
            $record->payments()->sync($paymentPivotData);

            $auditAction = match ($action) {
                'save_draft' => 'cash.reconciliation.draft',
                'submit_review' => 'cash.reconciliation.submitted',
                default => 'cash.reconciled',
            };

            AuditLog::record([
                'user_id' => $user->id,
                'action' => $auditAction,
                'auditable' => $record,
                'description' => "Reconciliation {$referenceNumber} ({$shift} shift on {$reconciliationDate}) saved as {$status}. Actual Cash: ₱".number_format($actualCash, 2).', Variance: ₱'.number_format($cashVariance, 2),
                'new_values' => [
                    'reference_number' => $referenceNumber,
                    'reconciliation_date' => $reconciliationDate,
                    'shift' => $shift,
                    'status' => $status,
                    'opening_cash' => $openingFloat,
                    'expected_cash' => $expectedCash,
                    'actual_cash' => $actualCash,
                    'cash_variance' => $cashVariance,
                ],
                'metadata' => [
                    'recorded_by' => $user->name,
                    'action' => $action,
                    'discrepancy_reason' => $validated['discrepancy_reason'] ?? null,
                ],
            ]);

            return $record;
        });

        $message = match ($action) {
            'save_draft' => "Reconciliation draft ({$reconciliation->reference_number}) saved successfully.",
            'submit_review' => "Reconciliation ({$reconciliation->reference_number}) submitted for supervisor review.",
            default => "Reconciliation ({$reconciliation->reference_number}) successfully recorded.",
        };

        return redirect()
            ->route('finance.reconciliations.index')
            ->with('success', $message);
    }

    /**
     * Update an existing draft cash reconciliation.
     */
    public function update(Request $request, CashReconciliation $reconciliation): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless($user?->can('cash.reconcile'), 403);

        if ($reconciliation->status === 'reconciled' || $reconciliation->status === 'closed') {
            abort(422, 'Completed reconciliations cannot be modified.');
        }

        $validated = $request->validate([
            'opening_cash_amount' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'actual_cash_amount' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'actual_card_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'actual_bank_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'discrepancy_reason' => ['nullable', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'action' => ['required', 'string', Rule::in(['save_draft', 'submit_review', 'finalize'])],
        ]);

        $openingFloat = round((float) $validated['opening_cash_amount'], 2);
        $actualCash = round((float) $validated['actual_cash_amount'], 2);
        $actualCard = round((float) ($validated['actual_card_amount'] ?? 0), 2);
        $actualBank = round((float) ($validated['actual_bank_amount'] ?? 0), 2);
        $action = $validated['action'];

        $reconciliationDate = $reconciliation->reconciliation_date->toDateString();
        $shift = $reconciliation->shift;

        $periodData = $this->calculatePeriodCollections($reconciliationDate, $shift, $reconciliation->id);
        $expectedCash = $periodData['cash_amount'];
        $expectedCard = $periodData['card_amount'];
        $expectedBank = $periodData['bank_amount'];

        $totalExpectedDrawerCash = round($openingFloat + $expectedCash, 2);
        $cashVariance = round($actualCash - $totalExpectedDrawerCash, 2);

        $status = 'draft';
        if ($action === 'save_draft') {
            $status = 'draft';
        } else {
            if (abs($cashVariance) <= 0.009) {
                $status = ($action === 'finalize') ? 'reconciled' : 'pending_review';
            } else {
                $reason = trim((string) ($validated['discrepancy_reason'] ?? ''));
                if (strlen($reason) < 5) {
                    throw ValidationException::withMessages([
                        'discrepancy_reason' => 'A cash variance of ₱'.number_format(abs($cashVariance), 2).' was detected. An explanation of at least 5 characters is required.',
                    ]);
                }
                $status = ($action === 'finalize') ? 'reconciled' : 'discrepancy';
            }
        }

        DB::transaction(function () use (
            $reconciliation,
            $user,
            $openingFloat,
            $expectedCash,
            $actualCash,
            $expectedCard,
            $actualCard,
            $expectedBank,
            $actualBank,
            $cashVariance,
            $status,
            $validated,
            $action,
            $periodData
        ): void {
            $locked = CashReconciliation::query()->whereKey($reconciliation->id)->lockForUpdate()->firstOrFail();

            $locked->update([
                'opening_cash_amount' => $openingFloat,
                'expected_cash_amount' => $expectedCash,
                'actual_cash_amount' => $actualCash,
                'expected_card_amount' => $expectedCard,
                'actual_card_amount' => $actualCard,
                'expected_bank_amount' => $expectedBank,
                'actual_bank_amount' => $actualBank,
                'difference_amount' => $cashVariance,
                'status' => $status,
                'discrepancy_reason' => $validated['discrepancy_reason'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'submitted_at' => ($action !== 'save_draft') ? now() : $locked->submitted_at,
                'closed_at' => ($status === 'reconciled') ? now() : $locked->closed_at,
            ]);

            $paymentPivotData = [];
            foreach ($periodData['raw_payments'] as $p) {
                $paymentPivotData[$p->id] = [
                    'payment_method' => $p->payment_method->value ?? (string) $p->payment_method,
                    'amount' => $p->amount,
                ];
            }
            $locked->payments()->sync($paymentPivotData);

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'cash.reconciliation.updated',
                'auditable' => $locked,
                'description' => "Updated reconciliation {$locked->reference_number} ({$status}). Actual Cash: ₱".number_format($actualCash, 2).', Variance: ₱'.number_format($cashVariance, 2),
                'new_values' => [
                    'status' => $status,
                    'opening_cash' => $openingFloat,
                    'actual_cash' => $actualCash,
                    'variance' => $cashVariance,
                ],
                'metadata' => ['action' => $action],
            ]);
        });

        return back()->with('success', "Reconciliation {$reconciliation->reference_number} updated.");
    }

    /**
     * Display the detailed cash reconciliation page with linked payments and audit trail.
     */
    public function show(CashReconciliation $reconciliation, Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless($user?->can('cash.reconcile') || $user?->can('reports.financial'), 403);

        $reconciliation->load([
            'recordedBy:id,name,email,role',
            'verifiedBy:id,name,email,role',
            'approvedBy:id,name,email,role',
            'auditLogs.user:id,name',
            'payments.reservation.guest',
            'payments.reservation.room',
            'payments.recordedBy',
        ]);

        $cashPayments = $reconciliation->payments->map(fn (Payment $p): array => [
            'id' => $p->id,
            'payment_number' => $p->payment_number,
            'amount' => (string) $p->amount,
            'payment_method' => $p->payment_method->value ?? (string) $p->payment_method,
            'payment_method_label' => $p->payment_method instanceof PaymentMethod ? $p->payment_method->label() : ucfirst($p->payment_method),
            'payment_date' => $p->payment_date?->toDateString(),
            'reservation_number' => $p->reservation?->reservation_number ?? '—',
            'guest_name' => $p->reservation?->guest ? trim($p->reservation->guest->first_name.' '.$p->reservation->guest->last_name) : '—',
            'room_number' => $p->reservation?->room?->room_number ?? '—',
            'recorded_by' => $p->recordedBy?->name ?? '—',
        ]);

        return Inertia::render('finance/reconciliations/show', [
            'reconciliation' => [
                'id' => $reconciliation->id,
                'reference_number' => $reconciliation->reference_number ?? "CR-{$reconciliation->id}",
                'reconciliation_date' => $reconciliation->reconciliation_date->toDateString(),
                'shift' => $reconciliation->shift,
                'opening_cash_amount' => (string) $reconciliation->opening_cash_amount,
                'expected_cash_amount' => (string) $reconciliation->expected_cash_amount,
                'actual_cash_amount' => (string) $reconciliation->actual_cash_amount,
                'expected_card_amount' => (string) ($reconciliation->expected_card_amount ?? '0.00'),
                'actual_card_amount' => (string) ($reconciliation->actual_card_amount ?? '0.00'),
                'expected_bank_amount' => (string) ($reconciliation->expected_bank_amount ?? '0.00'),
                'actual_bank_amount' => (string) ($reconciliation->actual_bank_amount ?? '0.00'),
                'difference_amount' => (string) $reconciliation->difference_amount,
                'status' => $reconciliation->status,
                'discrepancy_reason' => $reconciliation->discrepancy_reason,
                'notes' => $reconciliation->notes,
                'closed_at' => $reconciliation->closed_at?->toIso8601String(),
                'submitted_at' => $reconciliation->submitted_at?->toIso8601String(),
                'reviewed_at' => $reconciliation->reviewed_at?->toIso8601String(),
                'approved_at' => $reconciliation->approved_at?->toIso8601String(),
                'recorded_by' => $reconciliation->recordedBy ? [
                    'id' => $reconciliation->recordedBy->id,
                    'name' => $reconciliation->recordedBy->name,
                    'email' => $reconciliation->recordedBy->email,
                ] : null,
                'verified_by' => $reconciliation->verifiedBy ? [
                    'id' => $reconciliation->verifiedBy->id,
                    'name' => $reconciliation->verifiedBy->name,
                    'email' => $reconciliation->verifiedBy->email,
                ] : null,
                'approved_by' => $reconciliation->approvedBy ? [
                    'id' => $reconciliation->approvedBy->id,
                    'name' => $reconciliation->approvedBy->name,
                    'email' => $reconciliation->approvedBy->email,
                ] : null,
            ],
            'cashPayments' => $cashPayments,
            'auditLogs' => $reconciliation->auditLogs->map(fn (AuditLog $log): array => [
                'id' => $log->id,
                'action' => $log->action,
                'description' => $log->description,
                'created_at' => $log->created_at?->toIso8601String(),
                'user' => $log->user?->name ?? 'System',
            ]),
            'can' => [
                'review' => (bool) $user->can('cash.reconcile'),
                'approve' => (bool) ($user->hasRole(['super_admin', 'admin', 'manager']) || $user->can('roles.update')),
                'export' => (bool) ($user->can('reports.export') || $user->can('reports.financial')),
                'viewPayments' => (bool) $user->can('payment.view'),
            ],
        ]);
    }

    /**
     * Mark a discrepancy as reviewed / verified by a supervisor or finance manager.
     */
    public function review(Request $request, CashReconciliation $reconciliation): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless($user?->can('cash.reconcile'), 403);

        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        DB::transaction(function () use ($reconciliation, $user, $validated): void {
            $locked = CashReconciliation::query()->whereKey($reconciliation->id)->lockForUpdate()->firstOrFail();
            $oldStatus = $locked->status;

            $locked->update([
                'verified_by_user_id' => $user->id,
                'reviewed_at' => now(),
                'status' => 'reviewed',
                'notes' => $validated['notes']
                    ? ($locked->notes ? $locked->notes."\nReview Note: ".$validated['notes'] : $validated['notes'])
                    : $locked->notes,
            ]);

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'cash.reviewed',
                'auditable' => $locked,
                'description' => "Supervisor review completed for reconciliation {$locked->reference_number} by {$user->name}",
                'old_values' => ['status' => $oldStatus],
                'new_values' => ['status' => 'reviewed', 'verified_by' => $user->name, 'reviewed_at' => now()->toIso8601String()],
            ]);
        });

        return back()->with('success', 'Reconciliation discrepancy has been reviewed and signed off.');
    }

    /**
     * Approve and close the reconciliation.
     */
    public function approve(Request $request, CashReconciliation $reconciliation): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless(
            $user?->hasRole(['super_admin', 'admin', 'manager']) || $user?->can('roles.update') || $user?->can('cash.reconcile'),
            403
        );

        DB::transaction(function () use ($reconciliation, $user): void {
            $locked = CashReconciliation::query()->whereKey($reconciliation->id)->lockForUpdate()->firstOrFail();
            $oldStatus = $locked->status;

            $locked->update([
                'approved_by_user_id' => $user->id,
                'approved_at' => now(),
                'status' => 'reconciled',
                'closed_at' => now(),
            ]);

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'cash.approved',
                'auditable' => $locked,
                'description' => "Reconciliation {$locked->reference_number} approved and marked reconciled by {$user->name}",
                'old_values' => ['status' => $oldStatus],
                'new_values' => ['status' => 'reconciled', 'approved_by' => $user->name, 'approved_at' => now()->toIso8601String()],
            ]);
        });

        return back()->with('success', 'Reconciliation has been officially approved and closed.');
    }

    /**
     * Export reconciliations to CSV.
     */
    public function export(Request $request): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user?->can('reports.export') || $user?->can('reports.financial') || $user?->can('cash.reconcile'), 403);

        $reconciliations = CashReconciliation::query()
            ->with(['recordedBy:id,name', 'verifiedBy:id,name', 'approvedBy:id,name'])
            ->latest('reconciliation_date')
            ->latest('id')
            ->get();

        $filename = 'grandview-cash-reconciliation-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($reconciliations): void {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Reference',
                'Date',
                'Shift',
                'Opening Cash (PHP)',
                'Expected Collections (PHP)',
                'Actual Cash Count (PHP)',
                'Variance (PHP)',
                'Expected Card (PHP)',
                'Actual Card (PHP)',
                'Expected Bank (PHP)',
                'Actual Bank (PHP)',
                'Status',
                'Discrepancy Reason',
                'Prepared By',
                'Reviewed By',
                'Approved By',
                'Submitted At',
                'Approved At',
            ]);

            foreach ($reconciliations as $r) {
                fputcsv($handle, [
                    $r->reference_number ?? "CR-{$r->id}",
                    $r->reconciliation_date->toDateString(),
                    ucfirst($r->shift),
                    number_format((float) $r->opening_cash_amount, 2, '.', ''),
                    number_format((float) $r->expected_cash_amount, 2, '.', ''),
                    number_format((float) $r->actual_cash_amount, 2, '.', ''),
                    number_format((float) $r->difference_amount, 2, '.', ''),
                    number_format((float) $r->expected_card_amount, 2, '.', ''),
                    number_format((float) $r->actual_card_amount, 2, '.', ''),
                    number_format((float) $r->expected_bank_amount, 2, '.', ''),
                    number_format((float) $r->actual_bank_amount, 2, '.', ''),
                    ucfirst($r->status),
                    $r->discrepancy_reason ?? '—',
                    $r->recordedBy?->name ?? '—',
                    $r->verifiedBy?->name ?? '—',
                    $r->approvedBy?->name ?? '—',
                    $r->submitted_at?->toIso8601String() ?? '—',
                    $r->approved_at?->toIso8601String() ?? '—',
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Helper to compute recorded payments and grouping for a date and shift.
     * Prevents double-counting by excluding payments already bound to other completed/finalized reconciliations.
     *
     * @return array<string, mixed>
     */
    private function calculatePeriodCollections(string $date, string $shift, ?int $excludeReconciliationId = null): array
    {
        $paymentsQuery = Payment::query()
            ->where('status', PaymentStatus::Paid)
            ->whereNull('reversed_at')
            ->whereDate('payment_date', $date)
            ->with([
                'reservation:id,reservation_number,guest_id,room_id',
                'reservation.guest:id,first_name,last_name',
                'reservation.room:id,room_number',
                'recordedBy:id,name',
            ]);

        // If another non-draft reconciliation already reconciled a payment, exclude it
        $paymentsQuery->whereDoesntHave('cashReconciliations', function ($q) use ($excludeReconciliationId) {
            $q->whereIn('status', ['reconciled', 'reviewed', 'pending_review', 'closed', 'balanced', 'overage', 'shortage']);
            if ($excludeReconciliationId) {
                $q->where('cash_reconciliations.id', '!=', $excludeReconciliationId);
            }
        });

        // All un-reconciled verified payments for the business date are included in the period collections.
        // Once attached, whereDoesntHave prevents them from being counted twice across overlapping shifts or reconciliations.
        $payments = $paymentsQuery->get();

        $cashPayments = $payments->where('payment_method', PaymentMethod::Cash);
        $cardPayments = $payments->where('payment_method', PaymentMethod::Card);
        $bankPayments = $payments->filter(fn (Payment $p) => in_array($p->payment_method, [PaymentMethod::BankTransfer, PaymentMethod::GCash]));

        $cashSum = (float) $cashPayments->sum('amount');
        $cardSum = (float) $cardPayments->sum('amount');
        $bankSum = (float) $bankPayments->sum('amount');
        $totalSum = (float) $payments->sum('amount');

        // Check if existing reconciliation exists for this date and shift
        $existing = CashReconciliation::query()
            ->whereDate('reconciliation_date', $date)
            ->where('shift', $shift)
            ->first();

        $formattedTransactions = $payments->map(fn (Payment $p): array => [
            'id' => $p->id,
            'payment_number' => $p->payment_number,
            'amount' => (string) $p->amount,
            'payment_method' => $p->payment_method->value ?? (string) $p->payment_method,
            'payment_method_label' => $p->payment_method instanceof PaymentMethod ? $p->payment_method->label() : ucfirst($p->payment_method),
            'payment_date' => $p->payment_date?->toDateString(),
            'reservation_number' => $p->reservation?->reservation_number ?? '—',
            'guest_name' => $p->reservation?->guest ? trim($p->reservation->guest->first_name.' '.$p->reservation->guest->last_name) : '—',
            'room_number' => $p->reservation?->room?->room_number ?? '—',
            'recorded_by' => $p->recordedBy?->name ?? '—',
            'is_reconciled' => $existing ? true : false,
        ])->values()->all();

        return [
            'date' => $date,
            'shift' => $shift,
            'cash_amount' => round($cashSum, 2),
            'cash_count' => $cashPayments->count(),
            'card_amount' => round($cardSum, 2),
            'card_count' => $cardPayments->count(),
            'bank_amount' => round($bankSum, 2),
            'bank_count' => $bankPayments->count(),
            'total_amount' => round($totalSum, 2),
            'total_count' => $payments->count(),
            'transactions' => $formattedTransactions,
            'raw_payments' => $payments,
            'existing_reconciliation' => $existing ? [
                'id' => $existing->id,
                'reference_number' => $existing->reference_number ?? "CR-{$existing->id}",
                'status' => $existing->status,
                'opening_cash_amount' => (string) $existing->opening_cash_amount,
                'expected_cash_amount' => (string) $existing->expected_cash_amount,
                'actual_cash_amount' => (string) $existing->actual_cash_amount,
                'difference_amount' => (string) $existing->difference_amount,
                'discrepancy_reason' => $existing->discrepancy_reason,
                'notes' => $existing->notes,
            ] : null,
        ];
    }
}
