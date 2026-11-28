<?php

namespace App\Models;

use App\Jobs\SendEmailVerificationNotificationJob;
use App\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Auth\MustVerifyEmail;
use Illuminate\Contracts\Auth\MustVerifyEmail as MustVerifyEmailContract;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Traits\HasRoles;

/**
 * @property int $id
 * @property string $name
 * @property UserRole $role
 * @property string $email
 * @property string|null $avatar_path
 * @property-read string|null $avatar
 * @property bool $is_active
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'role', 'is_active', 'avatar_path'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmailContract
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, MustVerifyEmail, Notifiable;

    /**
     * @var list<string>
     */
    protected $appends = ['avatar'];

    public function getAvatarAttribute(): ?string
    {
        if (! $this->avatar_path) {
            return null;
        }

        if (str_starts_with($this->avatar_path, 'http://') || str_starts_with($this->avatar_path, 'https://')) {
            return $this->avatar_path;
        }

        return Storage::disk('public')->url($this->avatar_path);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'is_active' => 'boolean',
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    protected static function booted(): void
    {
        static::saved(function (User $user): void {
            if ($user->role !== null && ! empty($user->role->value)) {
                try {
                    $roleName = $user->role->value;
                    if (Role::query()->where('name', $roleName)->where('guard_name', 'web')->exists()) {
                        if (! $user->hasRole($roleName)) {
                            $user->syncRoles([$roleName]);
                        }
                    }
                } catch (\Throwable) {
                    // Ignore during initial migration/table setup
                }
            }
        });
    }

    public function isAdministrator(): bool
    {
        return $this->role === UserRole::Administrator;
    }

    public function isReservationStaff(): bool
    {
        return $this->role === UserRole::ReservationStaff;
    }

    public function isCustomer(): bool
    {
        return $this->role === UserRole::Customer;
    }

    public function hasUserRole(UserRole ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    public function canAccessAdministrativeModules(): bool
    {
        return $this->role !== null && $this->role !== UserRole::Customer && $this->role->isStaff();
    }

    /**
     * @return HasMany<Reservation, $this>
     */
    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class, 'customer_id');
    }

    /**
     * @return HasMany<PaymentVerification, $this>
     */
    public function paymentVerifications(): HasMany
    {
        return $this->hasMany(PaymentVerification::class, 'verified_by_user_id');
    }

    /**
     * @return HasMany<AuditLog, $this>
     */
    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }

    /**
     * Send the email verification notification via a queued job to avoid blocking registration.
     */
    public function sendEmailVerificationNotification(): void
    {
        SendEmailVerificationNotificationJob::dispatch($this);
    }
}
