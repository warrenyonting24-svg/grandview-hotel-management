<?php

namespace App\Services;

use App\FolioChargeStatus;
use App\Models\AuditLog;
use App\Models\FolioCharge;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\User;
use App\PaymentStatus;
use App\ReservationStatus;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PaymentLedgerService
{
    /**
     * Calculate the payments overview metrics from live ledger data.
     *
     * - Collected: all payments currently in the "paid" status (refunded / voided / rejected are excluded).
     * - Today: paid payments whose payment date is today.
     * - Outstanding: sum of positive remaining balances across non-cancelled reservations,
     *   using active folio charges (falling back to the reservation total) minus paid payments.
     * - Pending: payments awaiting verification (status "pending").
     * - Refunded: payments reversed through the refund workflow.
     *
     * @return array{
     *     collected: array{amount: float, count: int},
     *     today: array{amount: float, count: int, date: string},
     *     outstanding: array{amount: float, count: int},
     *     pending: array{amount: float, count: int},
     *     refunded: array{amount: float, count: int},
     * }
     */
    public function summary(): array
    {
        $byStatus = Payment::query()
            ->selectRaw('status, COUNT(*) as aggregate_count, COALESCE(SUM(amount), 0) as aggregate_sum')
            ->groupBy('status')
            ->get()
            ->keyBy(fn (Payment $row): string => $row->status instanceof PaymentStatus ? $row->status->value : (string) $row->status);

        $today = now()->toDateString();

        $todayRow = Payment::query()
            ->where('status', PaymentStatus::Paid)
            ->whereDate('payment_date', $today)
            ->selectRaw('COUNT(*) as aggregate_count, COALESCE(SUM(amount), 0) as aggregate_sum')
            ->first();

        $metric = fn (?Payment $row): array => [
            'amount' => round((float) ($row?->getAttribute('aggregate_sum') ?? 0), 2),
            'count' => (int) ($row?->getAttribute('aggregate_count') ?? 0),
        ];

        return [
            'collected' => $metric($byStatus->get(PaymentStatus::Paid->value)),
            'today' => [...$metric($todayRow), 'date' => $today],
            'outstanding' => $this->outstandingBalances(),
            'pending' => $metric($byStatus->get(PaymentStatus::Pending->value)),
            'refunded' => $metric($byStatus->get(PaymentStatus::Refunded->value)),
        ];
    }

    /**
     * Outstanding balances calculated in a single SQL query (no per-reservation N+1).
     *
     * @return array{amount: float, count: int}
     */
    public function outstandingBalances(): array
    {
        $chargesSub = FolioCharge::query()
            ->selectRaw('COALESCE(SUM(total_amount), 0)')
            ->whereColumn('folio_charges.reservation_id', 'reservations.id')
            ->where('status', FolioChargeStatus::Active);

        $paidSub = Payment::query()
            ->selectRaw('COALESCE(SUM(amount), 0)')
            ->whereColumn('payments.reservation_id', 'reservations.id')
            ->where('status', PaymentStatus::Paid);

        $ledger = Reservation::query()
            ->where('status', '!=', ReservationStatus::Cancelled)
            ->select('reservations.id', 'reservations.total_amount')
            ->selectSub($chargesSub, 'active_charges')
            ->selectSub($paidSub, 'paid_sum');

        $balanceExpression = '(CASE WHEN active_charges > 0 THEN active_charges ELSE total_amount END) - paid_sum';

        $row = DB::query()
            ->fromSub($ledger, 'ledger')
            ->selectRaw("COALESCE(SUM(CASE WHEN {$balanceExpression} > 0 THEN {$balanceExpression} ELSE 0 END), 0) as outstanding_sum")
            ->selectRaw("COALESCE(SUM(CASE WHEN {$balanceExpression} > 0 THEN 1 ELSE 0 END), 0) as outstanding_count")
            ->first();

        return [
            'amount' => round((float) ($row->outstanding_sum ?? 0), 2),
            'count' => (int) ($row->outstanding_count ?? 0),
        ];
    }

    /**
     * Resolve who recorded each payment. Uses the recorded_by column when present and, for
     * historical rows captured before that column existed, the original audit log entry.
     * Payments with no reliable source resolve to null rather than a guessed value.
     *
     * @param  Collection<int, Payment>  $payments
     * @return array<int, array{id: int, name: string}|null>
     */
    public function recorders(Collection $payments): array
    {
        $map = [];
        $missing = [];

        foreach ($payments as $payment) {
            if ($payment->recorded_by_user_id && $payment->relationLoaded('recordedBy') && $payment->recordedBy) {
                $map[$payment->id] = ['id' => $payment->recordedBy->id, 'name' => $payment->recordedBy->name];
            } else {
                $map[$payment->id] = null;
                $missing[] = $payment->id;
            }
        }

        if ($missing !== []) {
            AuditLog::query()
                ->with('user:id,name')
                ->where('auditable_type', Payment::class)
                ->whereIn('auditable_id', $missing)
                ->whereIn('action', ['payment.recorded', 'payment.submitted'])
                ->whereNotNull('user_id')
                ->orderBy('id')
                ->get(['id', 'user_id', 'auditable_id'])
                ->each(function (AuditLog $log) use (&$map): void {
                    if ($map[$log->auditable_id] === null && $log->user) {
                        $map[$log->auditable_id] = ['id' => $log->user->id, 'name' => $log->user->name];
                    }
                });
        }

        return $map;
    }

    /**
     * Refund a settled payment. The original record is retained and marked as refunded so it
     * drops out of collected totals and the reservation balance is restored automatically.
     * Enforces configurable threshold validation for high-value refunds.
     */
    public function refund(Payment $payment, User $actor, string $reason, ?string $refundReference = null): Payment
    {
        return DB::transaction(function () use ($payment, $actor, $reason, $refundReference): Payment {
            $locked = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== PaymentStatus::Paid) {
                throw ValidationException::withMessages([
                    'reason' => 'Only settled (paid) payments can be refunded. This payment is '.$locked->status->label().'.',
                ]);
            }

            $threshold = (float) config('hotel.refund_approval_threshold', 10000.00);
            if ((float) $locked->amount > $threshold && ! $actor->can('payment.refund_high_value')) {
                throw ValidationException::withMessages([
                    'reason' => 'Refunds exceeding ₱'.number_format($threshold, 2).' require High-Value Refund authorization (Manager or Admin approval).',
                ]);
            }

            $locked->update([
                'status' => PaymentStatus::Refunded,
                'reversed_at' => now(),
                'reversed_by_user_id' => $actor->id,
                'reversal_reason' => $reason,
                'refund_reference' => $refundReference,
            ]);

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'payment.refunded',
                'auditable' => $locked,
                'description' => "Refunded payment {$locked->payment_number} of ₱".number_format((float) $locked->amount, 2).": {$reason}",
                'old_values' => ['status' => PaymentStatus::Paid->value],
                'new_values' => [
                    'status' => PaymentStatus::Refunded->value,
                    'reason' => $reason,
                    'refund_reference' => $refundReference,
                ],
                'metadata' => [
                    'amount' => (string) $locked->amount,
                    'reservation_id' => $locked->reservation_id,
                    'refund_reference' => $refundReference,
                ],
            ]);

            return $locked;
        });
    }

    /**
     * Void a payment recorded in error (a correction). The record stays in the ledger with
     * its reason; any open verification request is closed so it leaves the review queue.
     */
    public function void(Payment $payment, User $actor, string $reason): Payment
    {
        return DB::transaction(function () use ($payment, $actor, $reason): Payment {
            $locked = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status, [PaymentStatus::Paid, PaymentStatus::Pending], true)) {
                throw ValidationException::withMessages([
                    'reason' => 'Only paid or pending payments can be voided. This payment is '.$locked->status->label().'.',
                ]);
            }

            $previousStatus = $locked->status->value;

            $locked->update([
                'status' => PaymentStatus::Voided,
                'reversed_at' => now(),
                'reversed_by_user_id' => $actor->id,
                'reversal_reason' => $reason,
            ]);

            PaymentVerification::query()
                ->where('payment_id', $locked->id)
                ->where('status', 'pending')
                ->update([
                    'status' => 'rejected',
                    'rejection_reason' => "Voided as a correction: {$reason}",
                    'verified_by_user_id' => $actor->id,
                    'verified_at' => now(),
                ]);

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'payment.voided',
                'auditable' => $locked,
                'description' => "Voided payment {$locked->payment_number} of ₱".number_format((float) $locked->amount, 2).": {$reason}",
                'old_values' => ['status' => $previousStatus],
                'new_values' => ['status' => PaymentStatus::Voided->value, 'reason' => $reason],
                'metadata' => ['amount' => (string) $locked->amount, 'reservation_id' => $locked->reservation_id],
            ]);

            return $locked;
        });
    }
}
