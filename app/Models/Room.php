<?php

namespace App\Models;

use App\Models\RoomType as RoomTypeModel;
use App\RoomStatus;
use App\RoomType;
use Database\Factories\RoomFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

#[Fillable([
    'room_number',
    'room_type_id',
    'room_type',
    'floor',
    'capacity',
    'price_per_night',
    'status',
    'description',
    'image_path',
    'is_active',
])]
/**
 * @property int $id
 * @property string $room_number
 * @property RoomType $room_type
 * @property int $floor
 * @property int $capacity
 * @property string|float $price_per_night
 * @property RoomStatus $status
 * @property string|null $description
 * @property string|null $image_path
 * @property-read string|null $image_url
 * @property bool $is_active
 */
class Room extends Model
{
    /** @use HasFactory<RoomFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $appends = ['image_url'];

    public function getImageUrlAttribute(): ?string
    {
        return $this->image_path
            ? Storage::disk('public')->url($this->image_path)
            : null;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'room_type' => RoomType::class,
            'floor' => 'integer',
            'capacity' => 'integer',
            'price_per_night' => 'decimal:2',
            'status' => RoomStatus::class,
            'is_active' => 'boolean',
        ];
    }

    /**
     * @param  Builder<Room>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true);
    }

    /**
     * @param  Builder<Room>  $query
     */
    public function scopeSearch(Builder $query, ?string $search): void
    {
        $query->when($search, fn (Builder $query, string $search) => $query->where('room_number', 'like', "%{$search}%"));
    }

    /**
     * @return BelongsTo<RoomTypeModel, $this>
     */
    public function roomType(): BelongsTo
    {
        return $this->belongsTo(RoomTypeModel::class, 'room_type_id');
    }

    /**
     * @return HasMany<Reservation, $this>
     */
    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }
}
