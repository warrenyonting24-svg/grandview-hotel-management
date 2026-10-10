<?php

namespace App\Models;

use App\PaymentMethod;
use App\PaymentStatus;
use Database\Factories\PaymentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

#[Fillable([
    'reservation_id',
    'payment_number',
    'amount',
    'payment_method',
    'payment_date',
    'status',
    'reference_number',
    'notes',
    'recorded_by_user_id',
    'proof_path',
    'reversed_at',
    'reversed_by_user_id',
    'reversal_reason',
    'refund_reference',
])]
class Payment extends Model
{
    /** @use HasFactory<PaymentFactory> */
    use HasFactory;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => PaymentStatus::Paid,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'payment_method' => PaymentMethod::class,
            'payment_date' => 'date',
            'status' => PaymentStatus::class,
            'reversed_at' => 'datetime',
        ];
    }

    /**
     * Attributes hidden from serialization (the private storage path is never exposed).
     *
     * @var list<string>
     */
    protected $hidden = [
        'proof_path',
    ];

    /**
     * @var list<string>
     */
    protected $appends = [
        'has_proof',
    ];

    public function getHasProofAttribute(): bool
    {
        return $this->proof_path !== null;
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
    public function reversedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reversed_by_user_id');
    }

    /**
     * @return BelongsTo<Reservation, $this>
     */
    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    /**
     * @return HasOne<PaymentVerification, $this>
     */
    public function verification(): HasOne
    {
        return $this->hasOne(PaymentVerification::class);
    }

    /**
     * @return BelongsToMany<CashReconciliation, $this>
     */
    public function cashReconciliations(): BelongsToMany
    {
        return $this->belongsToMany(CashReconciliation::class, 'cash_reconciliation_payments')
            ->withPivot(['payment_method', 'amount'])
            ->withTimestamps();
    }

    /**
     * @param  Builder<Payment>  $query
     */
    public function scopeSearch(Builder $query, ?string $search): void
    {
        $query->when($search, function (Builder $query, string $search): void {
            $like = "%{$search}%";

            $query->where(function (Builder $query) use ($like): void {
                $query->where('payment_number', 'like', $like)
                    ->orWhere('reference_number', 'like', $like)
                    ->orWhereHas('reservation', function (Builder $query) use ($like): void {
                        $query->where('reservation_number', 'like', $like)
                            ->orWhereHas('guest', function (Builder $query) use ($like): void {
                                $query->where('first_name', 'like', $like)
                                    ->orWhere('last_name', 'like', $like)
                                    ->orWhere('email', 'like', $like)
                                    ->orWhereRaw("CONCAT(first_name, ' ', last_name) like ?", [$like]);
                            });
                    });
            });
        });
    }

    /**
     * @param  Builder<Payment>  $query
     */
    public function scopeFilterMethod(Builder $query, ?string $method): void
    {
        $query->when($method, fn (Builder $query, string $method) => $query->where('payment_method', $method));
    }

    /**
     * @param  Builder<Payment>  $query
     */
    public function scopeFilterStatus(Builder $query, ?string $status): void
    {
        $query->when($status, fn (Builder $query, string $status) => $query->where('status', $status));
    }

    /**
     * @param  Builder<Payment>  $query
     */
    public function scopeFilterDate(Builder $query, ?string $date): void
    {
        $query->when($date, fn (Builder $query, string $date) => $query->whereDate('payment_date', $date));
    }

    /**
     * @param  Builder<Payment>  $query
     */
    public function scopeFilterDateRange(Builder $query, ?string $from, ?string $to): void
    {
        $query
            ->when($from, fn (Builder $query, string $from) => $query->whereDate('payment_date', '>=', $from))
            ->when($to, fn (Builder $query, string $to) => $query->whereDate('payment_date', '<=', $to));
    }

    /**
     * @param  Builder<Payment>  $query
     */
    public function scopeFilterAmountRange(Builder $query, mixed $min, mixed $max): void
    {
        $query
            ->when(is_numeric($min), fn (Builder $query) => $query->where('amount', '>=', $min))
            ->when(is_numeric($max), fn (Builder $query) => $query->where('amount', '<=', $max));
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public static function createWithGeneratedNumber(array $attributes): self
    {
        return DB::transaction(function () use ($attributes): self {
            $payment = self::create([
                ...$attributes,
                'payment_number' => 'PAY-TEMP-'.Str::uuid(),
            ]);

            $number = (int) $payment->getKey();

            while (true) {
                try {
                    $payment->update([
                        'payment_number' => sprintf('PAY-%06d', $number),
                    ]);

                    break;
                } catch (QueryException $exception) {
                    if ($exception->getCode() !== '23000' && ($exception->errorInfo[1] ?? null) !== 1062) {
                        throw $exception;
                    }

                    $number++;
                }
            }

            return $payment;
        });
    }
}
