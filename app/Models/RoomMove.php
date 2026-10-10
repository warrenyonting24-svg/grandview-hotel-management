<?php

namespace App\Models;

use Database\Factories\RoomMoveFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

#[Fillable([
    'reservation_id',
    'from_room_id',
    'to_room_id',
    'user_id',
    'reason',
    'notes',
    'moved_at',
])]
/**
 * @property int $id
 * @property int $reservation_id
 * @property int $from_room_id
 * @property int $to_room_id
 * @property int|null $user_id
 * @property string $reason
 * @property string|null $notes
 * @property Carbon $moved_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 * @property-read Reservation $reservation
 * @property-read Room $fromRoom
 * @property-read Room $toRoom
 * @property-read User|null $user
 */
class RoomMove extends Model
{
    /** @use HasFactory<RoomMoveFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'moved_at' => 'datetime',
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
     * @return BelongsTo<Room, $this>
     */
    public function fromRoom(): BelongsTo
    {
        return $this->belongsTo(Room::class, 'from_room_id');
    }

    /**
     * @return BelongsTo<Room, $this>
     */
    public function toRoom(): BelongsTo
    {
        return $this->belongsTo(Room::class, 'to_room_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
