<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class PaymentVerification extends Model
{
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'payment_id',
        'reservation_id',
        'status',
        'verified_by_user_id',
        'verified_at',
        'rejection_reason',
        'notes',
    ];

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => 'pending',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'verified_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Payment, $this>
     */
    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    /**
     * @return BelongsTo<Reservation, $this>
     */
    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function verifiedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by_user_id');
    }

    /**
     * @return MorphMany<AuditLog, $this>
     */
    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable')->latest('id');
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopePending(Builder $query): void
    {
        $query->where('status', 'pending');
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopeVerified(Builder $query): void
    {
        $query->where('status', 'verified');
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopeRejected(Builder $query): void
    {
        $query->where('status', 'rejected');
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopeFilterStatus(Builder $query, ?string $status): void
    {
        if ($status && $status !== 'all') {
            $query->where('status', $status);
        }
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopeFilterMethod(Builder $query, ?string $method): void
    {
        if ($method && $method !== 'all') {
            $query->whereHas('payment', fn (Builder $q) => $q->where('payment_method', $method));
        }
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopeFilterVerifier(Builder $query, mixed $verifierId): void
    {
        if ($verifierId && $verifierId !== 'all') {
            $query->where('verified_by_user_id', (int) $verifierId);
        }
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopeFilterDateRange(Builder $query, ?string $startDate, ?string $endDate): void
    {
        if ($startDate) {
            $query->whereDate('created_at', '>=', $startDate);
        }

        if ($endDate) {
            $query->whereDate('created_at', '<=', $endDate);
        }
    }

    /**
     * @param  Builder<PaymentVerification>  $query
     */
    public function scopeSearch(Builder $query, ?string $search): void
    {
        if (! $search) {
            return;
        }

        $search = trim($search);
        $like = "%{$search}%";

        $cleanId = null;
        if (preg_match('/^VER-0*(\d+)$/i', $search, $matches)) {
            $cleanId = (int) $matches[1];
        } elseif (ctype_digit($search)) {
            $cleanId = (int) $search;
        }

        $query->where(function (Builder $query) use ($like, $cleanId): void {
            if ($cleanId !== null) {
                $query->where('id', $cleanId);
            } else {
                $query->where('id', 'like', $like);
            }

            $query->orWhere('rejection_reason', 'like', $like)
                ->orWhere('notes', 'like', $like)
                ->orWhereHas('payment', function (Builder $q) use ($like): void {
                    $q->where('payment_number', 'like', $like)
                        ->orWhere('reference_number', 'like', $like);
                })
                ->orWhereHas('reservation', function (Builder $q) use ($like): void {
                    $q->where('reservation_number', 'like', $like)
                        ->orWhereHas('guest', function (Builder $g) use ($like): void {
                            $g->where('first_name', 'like', $like)
                                ->orWhere('last_name', 'like', $like)
                                ->orWhere('email', 'like', $like)
                                ->orWhereRaw("CONCAT(first_name, ' ', last_name) LIKE ?", [$like]);
                        })
                        ->orWhereHas('customer', function (Builder $c) use ($like): void {
                            $c->where('name', 'like', $like)
                                ->orWhere('email', 'like', $like);
                        });
                });
        });
    }
}
