<?php

namespace App\Models;

use Database\Factories\CashReconciliationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string|null $reference_number
 * @property Carbon $reconciliation_date
 * @property string $shift
 * @property int $recorded_by_user_id
 * @property int|null $verified_by_user_id
 * @property int|null $approved_by_user_id
 * @property string $opening_cash_amount
 * @property string $expected_cash_amount
 * @property string $actual_cash_amount
 * @property string $expected_card_amount
 * @property string $actual_card_amount
 * @property string $expected_bank_amount
 * @property string $actual_bank_amount
 * @property string $difference_amount
 * @property string $status
 * @property string|null $discrepancy_reason
 * @property string|null $notes
 * @property Carbon|null $closed_at
 * @property Carbon|null $submitted_at
 * @property Carbon|null $reviewed_at
 * @property Carbon|null $approved_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'reference_number',
    'reconciliation_date',
    'shift',
    'recorded_by_user_id',
    'verified_by_user_id',
    'approved_by_user_id',
    'opening_cash_amount',
    'expected_cash_amount',
    'actual_cash_amount',
    'expected_card_amount',
    'actual_card_amount',
    'expected_bank_amount',
    'actual_bank_amount',
    'difference_amount',
    'status',
    'discrepancy_reason',
    'notes',
    'closed_at',
    'submitted_at',
    'reviewed_at',
    'approved_at',
])]
class CashReconciliation extends Model
{
    /** @use HasFactory<CashReconciliationFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'reconciliation_date' => 'date',
            'opening_cash_amount' => 'decimal:2',
            'expected_cash_amount' => 'decimal:2',
            'actual_cash_amount' => 'decimal:2',
            'expected_card_amount' => 'decimal:2',
            'actual_card_amount' => 'decimal:2',
            'expected_bank_amount' => 'decimal:2',
            'actual_bank_amount' => 'decimal:2',
            'difference_amount' => 'decimal:2',
            'closed_at' => 'datetime',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'approved_at' => 'datetime',
        ];
    }

    /**
     * Generate a unique reconciliation reference (e.g. CR-20261010-0001).
     */
    public static function generateReference(string $date): string
    {
        $prefix = 'CR-'.str_replace('-', '', $date).'-';
        $latest = static::query()
            ->where('reference_number', 'like', $prefix.'%')
            ->orderByDesc('id')
            ->value('reference_number');

        if ($latest && preg_match('/-(\d+)$/', $latest, $matches)) {
            $nextSequence = (int) $matches[1] + 1;
        } else {
            $nextSequence = 1;
        }

        return $prefix.str_pad((string) $nextSequence, 4, '0', STR_PAD_LEFT);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by_user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function verifiedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by_user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by_user_id');
    }

    /**
     * @return MorphMany<AuditLog, $this>
     */
    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }

    /**
     * @return BelongsToMany<Payment, $this>
     */
    public function payments(): BelongsToMany
    {
        return $this->belongsToMany(Payment::class, 'cash_reconciliation_payments')
            ->withPivot(['payment_method', 'amount'])
            ->withTimestamps();
    }

    /**
     * @param  Builder<CashReconciliation>  $query
     */
    public function scopeFilterDateRange(Builder $query, ?string $start, ?string $end): void
    {
        if ($start) {
            $query->whereDate('reconciliation_date', '>=', $start);
        }

        if ($end) {
            $query->whereDate('reconciliation_date', '<=', $end);
        }
    }

    /**
     * @param  Builder<CashReconciliation>  $query
     */
    public function scopeFilterStatus(Builder $query, ?string $status): void
    {
        if ($status && $status !== 'all') {
            $query->where('status', $status);
        }
    }

    /**
     * @param  Builder<CashReconciliation>  $query
     */
    public function scopeFilterShift(Builder $query, ?string $shift): void
    {
        if ($shift && $shift !== 'all') {
            $query->where('shift', $shift);
        }
    }

    /**
     * @param  Builder<CashReconciliation>  $query
     */
    public function scopeSearch(Builder $query, ?string $search): void
    {
        if (! $search) {
            return;
        }

        $term = '%'.trim($search).'%';
        $query->where(function (Builder $q) use ($term): void {
            $q->where('reference_number', 'like', $term)
                ->orWhere('discrepancy_reason', 'like', $term)
                ->orWhere('notes', 'like', $term)
                ->orWhere('shift', 'like', $term)
                ->orWhereHas('recordedBy', function (Builder $userQuery) use ($term): void {
                    $userQuery->where('name', 'like', $term)
                        ->orWhere('email', 'like', $term);
                })
                ->orWhereHas('verifiedBy', function (Builder $userQuery) use ($term): void {
                    $userQuery->where('name', 'like', $term)
                        ->orWhere('email', 'like', $term);
                })
                ->orWhereHas('approvedBy', function (Builder $userQuery) use ($term): void {
                    $userQuery->where('name', 'like', $term)
                        ->orWhere('email', 'like', $term);
                });
        });
    }
}
