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
        ];
    }

    /**
     * @return BelongsTo<Reservation, $this>
     */
    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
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
                    ->orWhereHas('reservation', function (Builder $query) use ($like): void {
                        $query->where('reservation_number', 'like', $like)
                            ->orWhereHas('guest', function (Builder $query) use ($like): void {
                                $query->where('first_name', 'like', $like)
                                    ->orWhere('last_name', 'like', $like);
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
     * @param  array<string, mixed>  $attributes
     */
    public static function createWithGeneratedNumber(array $attributes): static
    {
        return DB::transaction(function () use ($attributes): static {
            $payment = static::create([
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
