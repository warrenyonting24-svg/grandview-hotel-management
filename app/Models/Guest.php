<?php

namespace App\Models;

use App\GuestIdType;
use Carbon\CarbonInterface;
use Database\Factories\GuestFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'first_name',
    'last_name',
    'email',
    'phone',
    'address',
    'city',
    'country',
    'id_type',
    'id_number',
    'date_of_birth',
    'notes',
    'is_active',
    'merged_into_guest_id',
    'merged_at',
])]
/**
 * @property int $id
 * @property string $first_name
 * @property string $last_name
 * @property string|null $email
 * @property string $phone
 * @property string|null $address
 * @property string|null $city
 * @property string|null $country
 * @property GuestIdType $id_type
 * @property string|null $id_number
 * @property CarbonInterface|null $date_of_birth
 * @property string|null $notes
 * @property bool $is_active
 * @property int|null $merged_into_guest_id
 * @property CarbonInterface|null $merged_at
 * @property-read string $full_name
 * @property-read string $guest_number
 * @property-read Guest|null $mergedInto
 */
class Guest extends Model
{
    /** @use HasFactory<GuestFactory> */
    use HasFactory;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'is_active' => true,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'id_type' => GuestIdType::class,
            'date_of_birth' => 'date',
            'is_active' => 'boolean',
            'merged_at' => 'datetime',
        ];
    }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    public function getGuestNumberAttribute(): string
    {
        return sprintf('GST-%05d', $this->id);
    }

    /**
     * @param  Builder<Guest>  $query
     */
    public function scopeSearch(Builder $query, ?string $search): void
    {
        $query->when($search, function (Builder $query, string $search): void {
            $trimmed = trim($search);
            $like = "%{$trimmed}%";

            // If user searched for GST-00123 or #123
            if (preg_match('/^(?:GST-)?#?(\d+)$/i', $trimmed, $matches)) {
                $id = (int) $matches[1];
                $query->where(function (Builder $q) use ($id, $like): void {
                    $q->where('id', $id)
                        ->orWhere('first_name', 'like', $like)
                        ->orWhere('last_name', 'like', $like)
                        ->orWhere('email', 'like', $like)
                        ->orWhere('phone', 'like', $like)
                        ->orWhere('id_number', 'like', $like);
                });

                return;
            }

            $query->where(function (Builder $query) use ($like): void {
                $query->where('first_name', 'like', $like)
                    ->orWhere('last_name', 'like', $like)
                    ->orWhereRaw("CONCAT(first_name, ' ', last_name) LIKE ?", [$like])
                    ->orWhere('email', 'like', $like)
                    ->orWhere('phone', 'like', $like)
                    ->orWhere('id_number', 'like', $like);
            });
        });
    }

    /**
     * @return HasMany<Reservation, $this>
     */
    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function mergedInto(): BelongsTo
    {
        return $this->belongsTo(Guest::class, 'merged_into_guest_id');
    }

    /**
     * @return HasMany<Guest, $this>
     */
    public function mergedGuests(): HasMany
    {
        return $this->hasMany(Guest::class, 'merged_into_guest_id');
    }

    /**
     * @return HasMany<GuestMerge, $this>
     */
    public function mergesAsSource(): HasMany
    {
        return $this->hasMany(GuestMerge::class, 'source_guest_id');
    }

    /**
     * @return HasMany<GuestMerge, $this>
     */
    public function mergesAsSurviving(): HasMany
    {
        return $this->hasMany(GuestMerge::class, 'surviving_guest_id');
    }
}
