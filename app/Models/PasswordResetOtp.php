<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $email
 * @property string $code_hash
 * @property int $attempts
 * @property int $max_attempts
 * @property Carbon $expires_at
 * @property Carbon|null $verified_at
 * @property string|null $reset_token
 * @property Carbon|null $reset_token_expires_at
 * @property Carbon|null $used_at
 * @property string|null $ip_address
 * @property string|null $user_agent
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'email',
    'code_hash',
    'attempts',
    'max_attempts',
    'expires_at',
    'verified_at',
    'reset_token',
    'reset_token_expires_at',
    'used_at',
    'ip_address',
    'user_agent',
])]
#[Hidden(['code_hash', 'reset_token'])]
class PasswordResetOtp extends Model
{
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'attempts' => 'integer',
            'max_attempts' => 'integer',
            'expires_at' => 'datetime',
            'verified_at' => 'datetime',
            'reset_token_expires_at' => 'datetime',
            'used_at' => 'datetime',
        ];
    }

    public function isExpired(): bool
    {
        return $this->expires_at->isPast();
    }

    public function isVerified(): bool
    {
        return $this->verified_at !== null;
    }

    public function isUsed(): bool
    {
        return $this->used_at !== null;
    }

    public function hasExceededMaxAttempts(): bool
    {
        return $this->attempts >= $this->max_attempts;
    }

    public function isValidForVerification(): bool
    {
        return ! $this->isExpired()
            && ! $this->isVerified()
            && ! $this->isUsed()
            && ! $this->hasExceededMaxAttempts();
    }

    public function isValidResetToken(string $token): bool
    {
        if (empty($this->reset_token) || empty($token)) {
            return false;
        }

        if (! hash_equals($this->reset_token, $token)) {
            return false;
        }

        if (! $this->isVerified() || $this->isUsed()) {
            return false;
        }

        if ($this->reset_token_expires_at === null || $this->reset_token_expires_at->isPast()) {
            return false;
        }

        return true;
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

    public static function createForEmail(string $email, string $code, int $maxAttempts = 5): static
    {
        return static::create([
            'email' => Str::lower(trim($email)),
            'code_hash' => Hash::make($code),
            'attempts' => 0,
            'max_attempts' => $maxAttempts,
            'expires_at' => Carbon::now()->addMinutes(5),
            'ip_address' => '127.0.0.1',
        ]);
    }

    public function markVerified(): string
    {
        $token = Str::random(64);

        $this->update([
            'verified_at' => Carbon::now(),
            'reset_token' => $token,
            'reset_token_expires_at' => Carbon::now()->addMinutes(15),
        ]);

        return $token;
    }
}
