<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\GuestMergeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'source_guest_id',
    'surviving_guest_id',
    'user_id',
    'reason',
    'notes',
    'reservations_moved_count',
])]
/**
 * @property int $id
 * @property int $source_guest_id
 * @property int $surviving_guest_id
 * @property int $user_id
 * @property string $reason
 * @property string|null $notes
 * @property int $reservations_moved_count
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Guest $sourceGuest
 * @property-read Guest $survivingGuest
 * @property-read User $user
 */
class GuestMerge extends Model
{
    /** @use HasFactory<GuestMergeFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function sourceGuest(): BelongsTo
    {
        return $this->belongsTo(Guest::class, 'source_guest_id');
    }

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function survivingGuest(): BelongsTo
    {
        return $this->belongsTo(Guest::class, 'surviving_guest_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
