<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\SensitiveActionVerificationNotification;
use App\UserRole;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\Models\Role;

class SensitiveActionService
{
    private const MAX_ATTEMPTS = 5;

    private const DECAY_SECONDS = 300; // 5 minutes

    private const CODE_EXPIRATION_MINUTES = 10;

    /**
     * Determine if a user account is an Administrator.
     */
    public function isProtectedSuperAdmin(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return $user->role === UserRole::Administrator || $user->hasRole('administrator');
    }

    /**
     * Determine if a role is the protected Administrator role.
     */
    public function isProtectedRole(Role|string $role): bool
    {
        $roleName = $role instanceof Role ? $role->name : $role;

        return $roleName === 'administrator';
    }

    /**
     * Verify whether an administrator may perform a sensitive action.
     * Requires valid current password or active email verification code.
     *
     * @throws ValidationException
     */
    public function verifySensitiveAction(User $actor, Request $request, string $actionDescription, ?array $context = []): bool
    {
        $rateLimitKey = 'sensitive_action:'.$actor->id;

        if (RateLimiter::tooManyAttempts($rateLimitKey, self::MAX_ATTEMPTS)) {
            $secondsRemaining = RateLimiter::availableIn($rateLimitKey);

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'security.verification_rate_limited',
                'description' => "Rate limit exceeded for sensitive action '{$actionDescription}'. Attempts blocked for {$secondsRemaining}s.",
                'metadata' => [
                    'action_description' => $actionDescription,
                    'seconds_remaining' => $secondsRemaining,
                    'context' => $context,
                ],
            ]);

            abort(429, __("Too many failed security verification attempts. Please wait {$secondsRemaining} seconds before trying again."));
        }

        $password = $request->input('password') ?? $request->input('current_password');
        $verificationCode = $request->input('verification_code');

        if (empty($password) && empty($verificationCode)) {
            throw ValidationException::withMessages([
                'password' => __('Security verification required. Please re-enter your current account password to authorize this action.'),
            ]);
        }

        // 1. Password verification path
        if (! empty($password)) {
            if (Hash::check($password, $actor->password)) {
                RateLimiter::clear($rateLimitKey);

                AuditLog::record([
                    'user_id' => $actor->id,
                    'action' => 'security.password_verification_passed',
                    'description' => "Password security verification passed for '{$actionDescription}'",
                    'metadata' => [
                        'action_description' => $actionDescription,
                        'context' => $context,
                    ],
                ]);

                return true;
            }

            RateLimiter::hit($rateLimitKey, self::DECAY_SECONDS);

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'security.password_verification_failed',
                'description' => "Invalid password supplied during security verification for '{$actionDescription}'",
                'metadata' => [
                    'action_description' => $actionDescription,
                    'context' => $context,
                ],
            ]);

            throw ValidationException::withMessages([
                'password' => __('The password provided does not match your current account credentials.'),
            ]);
        }

        // 2. Email verification code path
        if ($this->validateVerificationCode($actor, $verificationCode, $actionDescription)) {
            RateLimiter::clear($rateLimitKey);

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'security.email_verification_passed',
                'description' => "Email security code verification passed for '{$actionDescription}'",
                'metadata' => [
                    'action_description' => $actionDescription,
                    'context' => $context,
                ],
            ]);

            return true;
        }

        RateLimiter::hit($rateLimitKey, self::DECAY_SECONDS);

        AuditLog::record([
            'user_id' => $actor->id,
            'action' => 'security.email_verification_failed',
            'description' => "Invalid or expired verification code supplied for '{$actionDescription}'",
            'metadata' => [
                'action_description' => $actionDescription,
                'context' => $context,
            ],
        ]);

        throw ValidationException::withMessages([
            'verification_code' => __('The verification code is invalid or has expired.'),
        ]);
    }

    /**
     * Send a one-time verification code to the administrator's verified email.
     *
     * @throws ValidationException
     */
    public function sendVerificationCode(User $actor, string $actionDescription): void
    {
        $sendLimitKey = 'send_sensitive_code:'.$actor->id;

        if (RateLimiter::tooManyAttempts($sendLimitKey, 3)) {
            $secondsRemaining = RateLimiter::availableIn($sendLimitKey);
            throw ValidationException::withMessages([
                'verification_code' => __("Too many verification codes requested. Please wait {$secondsRemaining} seconds."),
            ]);
        }

        RateLimiter::hit($sendLimitKey, 600); // 10 minutes

        $code = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);

        $cachePayload = [
            'hash' => Hash::make($code),
            'action' => $actionDescription,
            'attempts' => 0,
            'expires_at' => now()->addMinutes(self::CODE_EXPIRATION_MINUTES)->timestamp,
        ];

        Cache::put(
            $this->codeCacheKey($actor->id),
            $cachePayload,
            now()->addMinutes(self::CODE_EXPIRATION_MINUTES)
        );

        $actor->notify(new SensitiveActionVerificationNotification($code, $actionDescription));

        AuditLog::record([
            'user_id' => $actor->id,
            'action' => 'security.verification_code_sent',
            'description' => "One-time security verification code dispatched to {$actor->email} for '{$actionDescription}'",
            'metadata' => [
                'action_description' => $actionDescription,
                'expires_in_minutes' => self::CODE_EXPIRATION_MINUTES,
            ],
        ]);
    }

    /**
     * Validate an email verification code securely.
     */
    private function validateVerificationCode(User $actor, string $enteredCode, string $actionDescription): bool
    {
        $cacheKey = $this->codeCacheKey($actor->id);
        $data = Cache::get($cacheKey);

        if (! is_array($data) || empty($data['hash']) || empty($data['expires_at'])) {
            return false;
        }

        // Expired
        if (now()->timestamp > $data['expires_at']) {
            Cache::forget($cacheKey);

            return false;
        }

        // Too many failed attempts with this particular code
        if (($data['attempts'] ?? 0) >= 3) {
            Cache::forget($cacheKey);

            return false;
        }

        $matches = Hash::check(trim($enteredCode), $data['hash']);

        if (! $matches) {
            $data['attempts'] = ($data['attempts'] ?? 0) + 1;
            Cache::put($cacheKey, $data, now()->addMinutes(self::CODE_EXPIRATION_MINUTES));

            return false;
        }

        // Invalidate code after single successful use
        Cache::forget($cacheKey);

        return true;
    }

    private function codeCacheKey(int $userId): string
    {
        return 'sensitive_sec_code_'.$userId;
    }
}
