<?php

namespace App\Http\Controllers;

use App\Http\Requests\ReversePaymentRequest;
use App\Http\Requests\StorePaymentRequest;
use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomType;
use App\Services\PaymentLedgerService;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PaymentController extends Controller
{
    /**
     * Roles allowed to approve / reject verification requests (mirrors the payment-verifications routes).
     *
     * @var list<UserRole>
     */
    private const VERIFIER_ROLES = [
        UserRole::SuperAdmin,
        UserRole::Admin,
        UserRole::Manager,
        UserRole::Finance,
        UserRole::FrontDesk,
    ];

    public function __construct(private PaymentLedgerService $ledger) {}

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'payment_method' => ['nullable', Rule::enum(PaymentMethod::class)],
            'status' => ['nullable', Rule::enum(PaymentStatus::class)],
            'payment_date' => ['nullable', 'date'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'amount_min' => ['nullable', 'numeric', 'min:0'],
            'amount_max' => ['nullable', 'numeric', 'min:0', 'gte:amount_min'],
            'per_page' => ['nullable', 'integer', Rule::in([15, 25, 50])],
        ]);

        $payments = Payment::query()
            ->with([
                'reservation:id,guest_id,room_id,reservation_number',
                'reservation.guest:id,first_name,last_name,email',
                'reservation.room:id,room_number',
                'recordedBy:id,name',
            ])
            ->search($filters['search'] ?? null)
            ->filterMethod($filters['payment_method'] ?? null)
            ->filterStatus($filters['status'] ?? null)
            ->filterDate($filters['payment_date'] ?? null)
            ->filterDateRange($filters['date_from'] ?? null, $filters['date_to'] ?? null)
            ->filterAmountRange($filters['amount_min'] ?? null, $filters['amount_max'] ?? null)
            ->latest('payment_date')
            ->latest('id')
            ->paginate((int) ($filters['per_page'] ?? 15))
            ->withQueryString();

        $recorders = $this->ledger->recorders($payments->getCollection());

        $payments->through(fn (Payment $payment): array => [
            'id' => $payment->id,
            'payment_number' => $payment->payment_number,
            'amount' => (string) $payment->amount,
            'payment_method' => $payment->payment_method->value,
            'payment_method_label' => $payment->payment_method->label(),
            'payment_date' => $payment->payment_date?->toDateString(),
            'created_at' => $payment->created_at?->toIso8601String(),
            'status' => $payment->status->value,
            'reference_number' => $payment->reference_number,
            'has_proof' => $payment->has_proof,
            'guest' => $payment->reservation?->guest ? [
                'id' => $payment->reservation->guest->id,
                'name' => trim($payment->reservation->guest->first_name.' '.$payment->reservation->guest->last_name),
                'email' => $payment->reservation->guest->email,
            ] : null,
            'reservation' => $payment->reservation ? [
                'id' => $payment->reservation->id,
                'reservation_number' => $payment->reservation->reservation_number,
                'room_number' => $payment->reservation->room?->room_number,
            ] : null,
            'recorded_by' => $recorders[$payment->id] ?? null,
        ]);

        $user = $request->user();

        return Inertia::render('payments/index', [
            'payments' => $payments,
            'filters' => $filters,
            'summary' => $this->ledger->summary(),
            'methods' => collect(PaymentMethod::cases())->map(fn (PaymentMethod $m): array => ['value' => $m->value, 'label' => $m->label()])->all(),
            'statuses' => collect(PaymentStatus::cases())->map(fn (PaymentStatus $s): array => ['value' => $s->value, 'label' => $s->label()])->all(),
            'can' => [
                'create' => $user->can('payment.create'),
                'verify' => $user->hasUserRole(...self::VERIFIER_ROLES),
                'viewReservations' => $user->can('reservations.view'),
                'viewGuests' => $user->can('guests.view'),
            ],
        ]);
    }

    public function searchReservations(Request $request): JsonResponse
    {
        $search = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
        ])['q'] ?? null;

        $reservations = Reservation::query()
            ->with(['guest', 'room', 'payments', 'charges'])
            ->where('status', '!=', ReservationStatus::Cancelled)
            ->search($search)
            ->latest()
            ->limit(15)
            ->get()
            ->map(fn (Reservation $res) => $this->formatReservationForPayment($res));

        return response()->json($reservations);
    }

    public function create(Request $request): Response
    {
        $selectedReservationId = $request->query('reservation_id');

        $selectedReservation = null;
        if ($selectedReservationId) {
            $selectedReservation = Reservation::query()
                ->with(['guest', 'room', 'payments', 'charges'])
                ->where('status', '!=', ReservationStatus::Cancelled)
                ->find($selectedReservationId);
        }

        $initialReservations = Reservation::query()
            ->with(['guest', 'room', 'payments', 'charges'])
            ->where('status', '!=', ReservationStatus::Cancelled)
            ->latest()
            ->limit(10)
            ->get();

        if ($selectedReservation && ! $initialReservations->contains('id', $selectedReservation->id)) {
            $initialReservations->prepend($selectedReservation);
        }

        $reservations = $initialReservations->map(fn (Reservation $res) => $this->formatReservationForPayment($res));

        return Inertia::render('payments/create', [
            'reservations' => $reservations,
            'selectedReservationId' => $selectedReservation ? (int) $selectedReservation->id : ($selectedReservationId ? (int) $selectedReservationId : null),
            'methods' => collect(PaymentMethod::cases())->map(fn (PaymentMethod $m): array => ['value' => $m->value, 'label' => $m->label()])->all(),
            'verificationMethods' => [PaymentMethod::BankTransfer->value, PaymentMethod::GCash->value],
            'defaultPaymentDate' => now()->toDateString(),
            'maxProofKilobytes' => StorePaymentRequest::MAX_PROOF_KILOBYTES,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatReservationForPayment(Reservation $res): array
    {
        $pending = '0.00';
        foreach ($res->payments->where('status', PaymentStatus::Pending) as $payment) {
            $pending = bcadd($pending, (string) $payment->amount, 2);
        }

        return [
            'id' => $res->id,
            'reservation_number' => $res->reservation_number,
            'guest' => [
                'first_name' => $res->guest->first_name,
                'last_name' => $res->guest->last_name,
                'email' => $res->guest->email,
                'phone' => $res->guest->phone,
            ],
            'room' => [
                'room_number' => $res->room->room_number,
                'room_type' => $res->room->room_type instanceof RoomType ? $res->room->room_type->value : (string) $res->room->room_type,
            ],
            'check_in_date' => Carbon::parse($res->check_in_date)->format('Y-m-d'),
            'check_out_date' => Carbon::parse($res->check_out_date)->format('Y-m-d'),
            'total_amount' => (float) $res->total_charges,
            'total_paid' => (float) $res->total_paid,
            'remaining_balance' => (float) $res->remaining_balance,
            'pending_amount' => (float) $pending,
            'status' => $res->status instanceof ReservationStatus ? $res->status->value : (string) $res->status,
        ];
    }

    public function store(StorePaymentRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $user = $request->user();
        $requiresVerification = (bool) ($validated['requires_verification'] ?? false);

        $proofPath = $request->hasFile('proof')
            ? $request->file('proof')->store('payment-proofs', 'local')
            : null;

        try {
            $payment = DB::transaction(function () use ($validated, $user, $requiresVerification, $proofPath): Payment {
                $reservation = Reservation::query()
                    ->whereKey($validated['reservation_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($reservation->status === ReservationStatus::Cancelled) {
                    throw ValidationException::withMessages([
                        'reservation_id' => 'Cancelled reservations cannot accept new payments.',
                    ]);
                }

                $amount = bcadd((string) $validated['amount'], '0.00', 2);
                $remaining = bcadd((string) $reservation->remaining_balance, '0.00', 2);
                $pending = bcadd((string) $reservation->payments()->where('status', PaymentStatus::Pending)->sum('amount'), '0.00', 2);

                if (bccomp($amount, bcsub($remaining, $pending, 2), 2) > 0) {
                    throw ValidationException::withMessages([
                        'amount' => 'Payment amount cannot exceed the remaining balance of ₱'.number_format((float) bcsub($remaining, $pending, 2), 2).'.',
                    ]);
                }

                $status = $requiresVerification ? PaymentStatus::Pending : PaymentStatus::Paid;

                $payment = Payment::createWithGeneratedNumber([
                    'reservation_id' => $reservation->id,
                    'amount' => $amount,
                    'payment_method' => $validated['payment_method'],
                    'payment_date' => $validated['payment_date'],
                    'status' => $status,
                    'reference_number' => $validated['reference_number'] ?? null,
                    'notes' => $validated['notes'] ?? null,
                    'recorded_by_user_id' => $user->id,
                    'proof_path' => $proofPath,
                ]);

                PaymentVerification::create([
                    'payment_id' => $payment->id,
                    'reservation_id' => $reservation->id,
                    'status' => $requiresVerification ? 'pending' : 'verified',
                    'verified_by_user_id' => $requiresVerification ? null : $user->id,
                    'verified_at' => $requiresVerification ? null : now(),
                    'notes' => $requiresVerification
                        ? 'Recorded by staff and queued for finance verification'
                        : 'Payment recorded directly by staff',
                ]);

                AuditLog::record([
                    'user_id' => $user->id,
                    'action' => 'payment.recorded',
                    'auditable' => $payment,
                    'description' => "Payment {$payment->payment_number} of ₱".number_format((float) $amount, 2)." recorded for reservation {$reservation->reservation_number}".($requiresVerification ? ' (pending verification)' : ''),
                    'new_values' => [
                        'amount' => $amount,
                        'payment_method' => $validated['payment_method'],
                        'status' => $status->value,
                        'has_proof' => $proofPath !== null,
                    ],
                ]);

                return $payment;
            });
        } catch (\Throwable $exception) {
            if ($proofPath) {
                Storage::disk('local')->delete($proofPath);
            }

            throw $exception;
        }

        return redirect()
            ->route('payments.show', $payment)
            ->with('success', $requiresVerification
                ? 'Payment recorded and queued for verification. The balance updates once it is verified.'
                : 'Payment recorded successfully.');
    }

    public function show(Request $request, Payment $payment): Response
    {
        $payment->load([
            'reservation.guest',
            'reservation.room',
            'reservation.charges',
            'reservation.payments' => fn ($query) => $query->with('recordedBy:id,name')->orderBy('payment_date')->orderBy('id'),
            'recordedBy:id,name',
            'reversedBy:id,name',
            'verification.verifiedBy:id,name',
        ]);

        $reservation = $payment->reservation;
        $recorders = $this->ledger->recorders($reservation?->payments ?? collect([$payment]));

        $verificationId = $payment->verification?->id;

        $auditTrail = AuditLog::query()
            ->with('user:id,name')
            ->where(function ($query) use ($payment, $verificationId): void {
                $query->where(fn ($q) => $q->where('auditable_type', Payment::class)->where('auditable_id', $payment->id));

                if ($verificationId) {
                    $query->orWhere(fn ($q) => $q->where('auditable_type', PaymentVerification::class)->where('auditable_id', $verificationId));
                }
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->map(fn (AuditLog $log): array => [
                'id' => $log->id,
                'action' => $log->action,
                'description' => $log->description,
                'user' => $log->user?->name,
                'created_at' => $log->created_at?->toIso8601String(),
            ]);

        $user = $request->user();
        $isPending = $payment->status === PaymentStatus::Pending;
        $hasOpenVerification = $payment->verification?->status === 'pending';

        return Inertia::render('payments/show', [
            'payment' => [
                ...$payment->only(['id', 'payment_number', 'amount', 'reference_number', 'notes', 'has_proof', 'reversal_reason', 'refund_reference']),
                'payment_method' => $payment->payment_method->value,
                'payment_method_label' => $payment->payment_method->label(),
                'payment_date' => $payment->payment_date?->toDateString(),
                'status' => $payment->status->value,
                'created_at' => $payment->created_at?->toIso8601String(),
                'reversed_at' => $payment->reversed_at?->toIso8601String(),
                'reversed_by' => $payment->reversedBy?->name,
                'recorded_by' => $recorders[$payment->id] ?? null,
                'verification' => $payment->verification ? [
                    'id' => $payment->verification->id,
                    'status' => $payment->verification->status,
                    'verified_by' => $payment->verification->verifiedBy?->name,
                    'verified_at' => $payment->verification->verified_at?->toIso8601String(),
                    'rejection_reason' => $payment->verification->rejection_reason,
                    'notes' => $payment->verification->notes,
                ] : null,
                'reservation' => $reservation ? [
                    'id' => $reservation->id,
                    'reservation_number' => $reservation->reservation_number,
                    'status' => $reservation->status->value,
                    'check_in_date' => $reservation->check_in_date?->toDateString(),
                    'check_out_date' => $reservation->check_out_date?->toDateString(),
                    'nights' => $reservation->number_of_nights,
                    'room' => $reservation->room ? [
                        'room_number' => $reservation->room->room_number,
                        'room_type' => $reservation->room->room_type instanceof RoomType ? $reservation->room->room_type->value : (string) $reservation->room->room_type,
                    ] : null,
                    'guest' => $reservation->guest ? [
                        'id' => $reservation->guest->id,
                        'first_name' => $reservation->guest->first_name,
                        'last_name' => $reservation->guest->last_name,
                        'email' => $reservation->guest->email,
                        'phone' => $reservation->guest->phone,
                    ] : null,
                ] : null,
            ],
            'reservationSummary' => [
                'total' => (float) ($reservation?->total_amount ?? 0),
                'charges' => (float) ($reservation?->total_charges ?? 0),
                'paid' => (float) ($reservation?->total_paid ?? 0),
                'remaining' => (float) ($reservation?->remaining_balance ?? 0),
            ],
            'history' => ($reservation?->payments ?? collect())->map(fn (Payment $item): array => [
                'id' => $item->id,
                'payment_number' => $item->payment_number,
                'amount' => (string) $item->amount,
                'payment_method_label' => $item->payment_method->label(),
                'payment_date' => $item->payment_date?->toDateString(),
                'status' => $item->status->value,
                'recorded_by' => $recorders[$item->id]['name'] ?? null,
                'is_current' => $item->id === $payment->id,
            ])->values(),
            'auditTrail' => $auditTrail,
            'refundThreshold' => (float) config('hotel.refund_approval_threshold', 10000.00),
            'can' => [
                'refund' => $user->can('payment.refund') && $payment->status === PaymentStatus::Paid,
                'refundHighValue' => $user->can('payment.refund_high_value'),
                'void' => $user->can('payment.refund') && in_array($payment->status, [PaymentStatus::Paid, PaymentStatus::Pending], true),
                'verify' => $isPending && $hasOpenVerification && ($user->can('payment.verify') || $user->hasUserRole(...self::VERIFIER_ROLES)),
                'receipt' => $user->can('documents.view'),
                'viewReservation' => $user->can('reservations.view'),
                'viewGuest' => $user->can('guests.view'),
                'recordPayment' => $user->can('payment.create') && $reservation && $reservation->status !== ReservationStatus::Cancelled && (float) $reservation->remaining_balance > 0,
            ],
        ]);
    }

    /**
     * Export the payments ledger as CSV.
     */
    public function export(Request $request): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user?->can('reports.export') || $user?->can('reports.financial') || $user?->can('payment.view'), 403);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'payment_method' => ['nullable', Rule::enum(PaymentMethod::class)],
            'status' => ['nullable', Rule::enum(PaymentStatus::class)],
            'payment_date' => ['nullable', 'date'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'amount_min' => ['nullable', 'numeric', 'min:0'],
            'amount_max' => ['nullable', 'numeric', 'min:0', 'gte:amount_min'],
        ]);

        $payments = Payment::query()
            ->with([
                'reservation:id,guest_id,room_id,reservation_number',
                'reservation.guest:id,first_name,last_name,email',
                'reservation.room:id,room_number',
                'recordedBy:id,name',
                'reversedBy:id,name',
            ])
            ->search($filters['search'] ?? null)
            ->filterMethod($filters['payment_method'] ?? null)
            ->filterStatus($filters['status'] ?? null)
            ->filterDate($filters['payment_date'] ?? null)
            ->filterDateRange($filters['date_from'] ?? null, $filters['date_to'] ?? null)
            ->filterAmountRange($filters['amount_min'] ?? null, $filters['amount_max'] ?? null)
            ->latest('payment_date')
            ->latest('id')
            ->get();

        $filename = 'grandview-payments-ledger-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($payments): void {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Payment Number',
                'Reservation Number',
                'Guest Name',
                'Guest Email',
                'Room Number',
                'Amount (PHP)',
                'Payment Method',
                'Status',
                'Reference Number',
                'Payment Date',
                'Recorded By',
                'Reversal Reason',
                'Refund Reference',
                'Reversed At',
                'Reversed By',
            ]);

            foreach ($payments as $payment) {
                fputcsv($handle, [
                    $payment->payment_number,
                    $payment->reservation?->reservation_number ?? '—',
                    $payment->reservation?->guest ? trim($payment->reservation->guest->first_name.' '.$payment->reservation->guest->last_name) : '—',
                    $payment->reservation?->guest?->email ?? '—',
                    $payment->reservation?->room?->room_number ?? '—',
                    number_format((float) $payment->amount, 2, '.', ''),
                    $payment->payment_method->label(),
                    $payment->status->label(),
                    $payment->reference_number ?? '—',
                    $payment->payment_date?->toDateString() ?? '—',
                    $payment->recordedBy?->name ?? '—',
                    $payment->reversal_reason ?? '—',
                    $payment->refund_reference ?? '—',
                    $payment->reversed_at?->toIso8601String() ?? '—',
                    $payment->reversedBy?->name ?? '—',
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Stream a privately stored proof-of-payment attachment to authorized staff.
     */
    public function proof(Payment $payment): StreamedResponse
    {
        abort_unless($payment->proof_path && Storage::disk('local')->exists($payment->proof_path), 404);

        return Storage::disk('local')->response(
            $payment->proof_path,
            $payment->payment_number.'-proof.'.pathinfo($payment->proof_path, PATHINFO_EXTENSION),
        );
    }

    public function refund(ReversePaymentRequest $request, Payment $payment): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $this->ledger->refund(
            $payment,
            $user,
            $request->validated('reason'),
            $request->validated('refund_reference')
        );

        return redirect()
            ->route('payments.show', $payment)
            ->with('success', "Payment {$payment->payment_number} was refunded. The reservation balance has been updated.");
    }

    public function void(ReversePaymentRequest $request, Payment $payment): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $this->ledger->void($payment, $user, $request->validated('reason'));

        return redirect()
            ->route('payments.show', $payment)
            ->with('success', "Payment {$payment->payment_number} was voided as a correction. The original record has been retained.");
    }

    public function receipt(Request $request, Payment $payment): Response
    {
        $payment->load(['reservation.guest', 'reservation.room', 'recordedBy:id,name']);

        $reservation = $payment->reservation;
        if ($reservation) {
            $reservation->append([
                'total_paid',
                'total_charges',
                'remaining_balance',
            ]);
        }

        $currentRemaining = $reservation ? (string) $reservation->remaining_balance : '0.00';
        $paymentAmount = (string) $payment->amount;
        $previousBalance = $payment->status === PaymentStatus::Paid
            ? bcadd($currentRemaining, $paymentAmount, 2)
            : $currentRemaining;

        $recordedBy = $this->ledger->recorders(collect([$payment]))[$payment->id]['name'] ?? null;
        if ($recordedBy === null && $payment->notes && preg_match('/Processed by ([^()]+)/', $payment->notes, $matches)) {
            $recordedBy = trim($matches[1]);
        }

        return Inertia::render('payments/documents/receipt', [
            'payment' => $payment,
            'receiptNumber' => sprintf('REC-%06d', $payment->id),
            'previousBalance' => (float) $previousBalance,
            'remainingBalance' => (float) $currentRemaining,
            'recordedBy' => $recordedBy,
            'printedAt' => Carbon::now()->toIso8601String(),
            'hotelInfo' => [
                'name' => 'Grandview Hotel & Suites',
                'tagline' => 'Luxury Hospitality & Suites',
                'address' => '100 Grand Boulevard, Bonifacio Global City, Metro Manila, Philippines 1634',
                'phone' => '+63 (2) 8123-4567',
                'email' => 'finance@grandviewhotel.com',
                'website' => 'www.grandviewhotel.com',
                'tin' => 'TIN 004-892-110-000 VAT Reg.',
            ],
            'backUrl' => route('payments.show', $payment),
        ]);
    }
}
