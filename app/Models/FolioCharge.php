<?php

namespace App\Models;

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use Database\Factories\FolioChargeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

#[Fillable([
    'reservation_id',
    'charge_category',
    'description',
    'quantity',
    'unit_price',
    'total_amount',
    'charge_date',
    'created_by_user_id',
    'notes',
    'status',
])]
/**
 * @property int $id
 * @property int $reservation_id
 * @property FolioChargeCategory $charge_category
 * @property string $description
 * @property int $quantity
 * @property string|float $unit_price
 * @property string|float $total_amount
 * @property Carbon $charge_date
 * @property int|null $created_by_user_id
 * @property string|null $notes
 * @property FolioChargeStatus $status
 * @property-read Reservation $reservation
 * @property-read User|null $creator
 */
class FolioCharge extends Model
{
    /** @use HasFactory<FolioChargeFactory> */
    use HasFactory;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'charge_category' => FolioChargeCategory::Other,
        'quantity' => 1,
        'status' => FolioChargeStatus::Active,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'charge_category' => FolioChargeCategory::class,
            'quantity' => 'integer',
            'unit_price' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'charge_date' => 'datetime',
            'status' => FolioChargeStatus::class,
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
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    /**
     * @param  Builder<FolioCharge>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('status', FolioChargeStatus::Active);
    }
}
