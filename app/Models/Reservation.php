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
])]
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
            return (float) $this->payments
                ->where('status', PaymentStatus::Paid)
                ->sum('amount');
        }

        return (float) $this->payments()
            ->where('status', PaymentStatus::Paid)
            ->sum('amount');
    }

    public function getRemainingBalanceAttribute(): float
    {
        $remaining = (float) $this->total_amount - $this->total_paid;

        return max(0.0, round($remaining, 2));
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
     */
    public function scopeOverlapping(
        Builder $query,
        int $roomId,
        string $checkIn,
        string $checkOut,
        ?int $ignoreReservationId = null
    ): Builder {
        return $query->where('room_id', $roomId)
            ->whereIn('status', [
                ReservationStatus::Pending,
                ReservationStatus::Confirmed,
                ReservationStatus::CheckedIn,
            ])
            ->where(function (Builder $query) use ($checkIn, $checkOut): void {
                $query->where('check_in_date', '<', $checkOut)
                    ->where('check_out_date', '>', $checkIn);
            })
            ->when($ignoreReservationId, fn (Builder $query, int $id) => $query->where('id', '!=', $id));
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public static function createWithGeneratedNumber(array $attributes): static
    {
        return DB::transaction(function () use ($attributes): static {
            $reservation = static::create([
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
