<?php

namespace App\Models;

use App\PaymentStatus;
use App\ReservationStatus;
use Database\Factories\ReservationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

#[Fillable([
    'guest_id',
    'customer_id',
    'room_id',
    'reservation_number',
    'check_in_date',
    'check_out_date',
    'adults',
    'children',
    'status',
    'price_per_night',
    'number_of_nights',
    'total_amount',
    'special_requests',
    'notes',
    'checked_in_at',
    'checked_out_at',
    'no_show_at',
    'no_show_by_user_id',
    'confirmed_at',
    'confirmed_by_user_id',
    'cancelled_at',
    'cancelled_by_user_id',
    'cancellation_reason',
    'hold_expires_at',
])]
/**
 * @property int $id
 * @property int $guest_id
 * @property int|null $customer_id
 * @property int $room_id
 * @property string $reservation_number
 * @property Carbon $check_in_date
 * @property Carbon $check_out_date
 * @property int $adults
 * @property int $children
 * @property ReservationStatus $status
 * @property string|float $price_per_night
 * @property int $number_of_nights
 * @property string|float $total_amount
 * @property string|null $special_requests
 * @property string|null $notes
 * @property Carbon|null $checked_in_at
 * @property Carbon|null $checked_out_at
 * @property Carbon|null $no_show_at
 * @property int|null $no_show_by_user_id
 * @property-read Guest $guest
 * @property-read Room $room
 * @property-read float $total_paid
 * @property-read float $remaining_balance
 * @property-read string $payment_status
 */
class Reservation extends Model
{
    /** @use HasFactory<ReservationFactory> */
    use HasFactory;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'adults' => 1,
        'children' => 0,
        'status' => ReservationStatus::Confirmed,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'check_in_date' => 'date',
            'check_out_date' => 'date',
            'adults' => 'integer',
            'children' => 'integer',
            'status' => ReservationStatus::class,
            'price_per_night' => 'decimal:2',
            'number_of_nights' => 'integer',
            'total_amount' => 'decimal:2',
            'checked_in_at' => 'datetime',
            'checked_out_at' => 'datetime',
            'no_show_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'hold_expires_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function confirmedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmed_by_user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function cancelledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by_user_id');
    }

    /**
     * @return BelongsTo<Room, $this>
     */
    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    /**
     * @return HasMany<Payment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function getTotalPaidAttribute(): float
    {
        if ($this->relationLoaded('payments')) {
            $sum = '0.00';
            foreach ($this->payments->where('status', PaymentStatus::Paid) as $payment) {
                $sum = bcadd($sum, (string) $payment->amount, 2);
            }

            return (float) $sum;
        }

        $sum = (string) ($this->payments()
            ->where('status', PaymentStatus::Paid)
            ->sum('amount') ?? '0.00');

        return (float) $sum;
    }

    public function getTotalChargesAttribute(): float
    {
        return (float) $this->total_amount;
    }

    public function getRoomChargesAttribute(): float
    {
        return (float) $this->total_amount;
    }

    public function getAdditionalChargesAttribute(): float
    {
        return 0.0;
    }

    public function getRemainingBalanceAttribute(): float
    {
        $charges = number_format($this->total_charges, 2, '.', '');
        $paid = number_format($this->total_paid, 2, '.', '');
        $diff = bcsub($charges, $paid, 2);

        return bccomp($diff, '0.00', 2) <= 0 ? 0.0 : (float) $diff;
    }

    public function getPaymentStatusAttribute(): string
    {
        $charges = (float) $this->total_charges;
        $paid = (float) $this->total_paid;
        $remaining = (float) $this->remaining_balance;

        if ($charges > 0 && $remaining <= 0 && $paid > 0) {
            return 'paid';
        }

        if ($paid > 0 && $remaining > 0) {
            return 'partially_paid';
        }

        $payments = $this->relationLoaded('payments') ? $this->payments : $this->payments()->get();

        if ($payments->contains(fn ($p) => $p->status === PaymentStatus::Pending)) {
            return 'pending_verification';
        }

        if ($payments->isNotEmpty() && $payments->every(fn ($p) => $p->status === PaymentStatus::Rejected)) {
            return 'rejected';
        }

        return 'unpaid';
    }

    /**
     * @param  Builder<Reservation>  $query
     */
    public function scopeSearch(Builder $query, ?string $search): void
    {
        $query->when($search, function (Builder $query, string $search): void {
            $like = "%{$search}%";

            $query->where(function (Builder $query) use ($like): void {
                $query->where('reservation_number', 'like', $like)
                    ->orWhereHas('guest', function (Builder $query) use ($like): void {
                        $query->where('first_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like)
                            ->orWhere('email', 'like', $like);
                    })
                    ->orWhereHas('room', function (Builder $query) use ($like): void {
                        $query->where('room_number', 'like', $like);
                    });
            });
        });
    }

    /**
     * @param  Builder<Reservation>  $query
     */
    public function scopeFilterStatus(Builder $query, ?string $status): void
    {
        $query->when($status, fn (Builder $query, string $status) => $query->where('status', $status));
    }

    /**
     * @param  Builder<Reservation>  $query
     */
    public function scopeFilterCheckIn(Builder $query, ?string $date): void
    {
        $query->when($date, fn (Builder $query, string $date) => $query->whereDate('check_in_date', $date));
    }

    /**
     * @param  Builder<Reservation>  $query
     * @return Builder<Reservation>
     */
    public function scopeOverlapping(
        Builder $query,
        int $roomId,
        string $checkIn,
        string $checkOut,
        ?int $ignoreReservationId = null
    ): Builder {
        return $query->where('room_id', $roomId)
            ->where(function (Builder $query): void {
                $query->where('status', ReservationStatus::Confirmed)
                    ->orWhere(function (Builder $query): void {
                        $query->where('status', ReservationStatus::Pending)
                            ->where(function (Builder $query): void {
                                $query->whereNull('hold_expires_at')
                                    ->orWhere('hold_expires_at', '>', Carbon::now());
                            });
                    });
            })
            ->where(function (Builder $query) use ($checkIn, $checkOut): void {
                $query->whereDate('check_in_date', '<', $checkOut)
                    ->whereDate('check_out_date', '>', $checkIn);
            })
            ->when($ignoreReservationId, fn (Builder $query, int $id) => $query->where('id', '!=', $id));
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public static function createWithGeneratedNumber(array $attributes): self
    {
        return DB::transaction(function () use ($attributes): self {
            $reservation = self::create([
                ...$attributes,
                'reservation_number' => 'RES-TEMP-'.Str::uuid(),
            ]);

            $number = (int) $reservation->getKey();

            while (true) {
                try {
                    $reservation->update([
                        'reservation_number' => sprintf('RES-%05d', $number),
                    ]);

                    break;
                } catch (QueryException $exception) {
                    if ($exception->getCode() !== '23000' && ($exception->errorInfo[1] ?? null) !== 1062) {
                        throw $exception;
                    }

                    $number++;
                }
            }

            return $reservation;
        });
    }
}
