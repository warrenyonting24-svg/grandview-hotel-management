<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $user_id
 * @property string $email
 * @property string $code_hash
 * @property int $attempts
 * @property int $max_attempts
 * @property Carbon $expires_at
 * @property Carbon|null $verified_at
 * @property string|null $ip_address
 * @property string|null $user_agent
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read User $user
 */
#[Fillable([
    'user_id',
    'email',
    'code_hash',
    'attempts',
    'max_attempts',
    'expires_at',
    'verified_at',
    'ip_address',
    'user_agent',
])]
#[Hidden(['code_hash'])]
class EmailVerificationOtp extends Model
{
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'user_id' => 'integer',
            'attempts' => 'integer',
            'max_attempts' => 'integer',
            'expires_at' => 'datetime',
            'verified_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isExpired(): bool
    {
        return $this->expires_at->isPast();
    }

    public function isVerified(): bool
    {
        return $this->verified_at !== null;
    }

    public function hasExceededMaxAttempts(): bool
    {
        return $this->attempts >= $this->max_attempts;
    }

    public function isValidForVerification(): bool
    {
        return ! $this->isExpired()
            && ! $this->isVerified()
            && ! $this->hasExceededMaxAttempts();
    }

    public function secondsRemainingForCooldown(int $cooldownSeconds = 60): int
    {
        $created = $this->created_at ?? Carbon::now();
        $diff = Carbon::now()->diffInSeconds($created, false);
        $elapsed = abs($diff);

        if ($elapsed < $cooldownSeconds) {
            return $cooldownSeconds - (int) $elapsed;
        }

        return 0;
    }
}
