<?php

namespace App\Services;

use App\Mail\PasswordResetOtpMail;
use App\Models\AuditLog;
use App\Models\PasswordResetOtp;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class PasswordResetOtpService
{
    /**
     * Cooldown in seconds between OTP requests for the same email.
     */
    public const RESEND_COOLDOWN_SECONDS = 60;

    /**
     * Expiration duration in minutes for OTP codes.
     */
    public const OTP_EXPIRY_MINUTES = 5;

    /**
     * Expiration duration in minutes for reset authorization tokens.
     */
    public const RESET_TOKEN_EXPIRY_MINUTES = 15;

    /**
     * Maximum number of verification attempts allowed per OTP.
     */
    public const MAX_ATTEMPTS = 5;

    /**
     * Request and send a new OTP to the specified email.
     *
     * @return array{status: string, email: string, message: string, seconds_remaining?: int}
     */
    public function sendOtp(string $email, ?string $ip = null, ?string $userAgent = null): array
    {
        $normalizedEmail = Str::lower(trim($email));

        // Check for active cooldown on recent OTP requests for this email
        $recentOtp = PasswordResetOtp::query()
            ->where('email', $normalizedEmail)
            ->latest('id')
            ->first();

        if ($recentOtp && $recentOtp->secondsRemainingForCooldown(self::RESEND_COOLDOWN_SECONDS) > 0) {
            $secondsRemaining = $recentOtp->secondsRemainingForCooldown(self::RESEND_COOLDOWN_SECONDS);

            return [
                'status' => 'cooldown',
                'email' => $normalizedEmail,
                'seconds_remaining' => $secondsRemaining,
                'message' => "Please wait {$secondsRemaining} seconds before requesting a new verification code.",
            ];
        }

        $user = User::query()->where('email', $normalizedEmail)->first();

        if ($user && $user->is_active) {
            // Invalidate any previous unverified OTPs for this email to prevent multiple valid codes
            PasswordResetOtp::query()
                ->where('email', $normalizedEmail)
                ->whereNull('verified_at')
                ->whereNull('used_at')
                ->update(['expires_at' => Carbon::now()]);

            // Generate cryptographically secure 6-digit random code
            $otp = sprintf('%06d', random_int(100000, 999999));

            // Store securely hashed code
            $otpRecord = PasswordResetOtp::create([
                'email' => $normalizedEmail,
                'code_hash' => Hash::make($otp),
                'attempts' => 0,
                'max_attempts' => self::MAX_ATTEMPTS,
                'expires_at' => Carbon::now()->addMinutes(self::OTP_EXPIRY_MINUTES),
                'ip_address' => $ip,
                'user_agent' => $userAgent,
            ]);

            // Deliver OTP via mail system
            Mail::to($user->email)->send(new PasswordResetOtpMail($otp, $user));

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'auth.password_reset_otp_requested',
                'auditable' => $user,
                'description' => "Password reset OTP requested for {$user->email}",
                'new_values' => [
                    'ip_address' => $ip,
                    'otp_id' => $otpRecord->id,
                ],
            ]);
        } else {
            // Equalize timing to prevent user enumeration
            Hash::make('000000');
        }

        return [
            'status' => 'sent',
            'email' => $normalizedEmail,
            'message' => 'If your email is registered in our system, you will receive a 6-digit verification code shortly.',
        ];
    }

    /**
     * Verify the provided OTP code for the given email address.
     *
     * @return array{success: bool, error?: string, reset_token?: string, email?: string}
     */
    public function verifyOtp(string $email, string $code, ?string $ip = null): array
    {
        $normalizedEmail = Str::lower(trim($email));
        $cleanCode = trim($code);

        if (! preg_match('/^\d{6}$/', $cleanCode)) {
            return [
                'success' => false,
                'error' => 'Please enter a valid 6-digit numeric verification code.',
            ];
        }

        // Find the latest active OTP for this email
        /** @var PasswordResetOtp|null $record */
        $record = PasswordResetOtp::query()
            ->where('email', $normalizedEmail)
            ->whereNull('used_at')
            ->latest('id')
            ->first();

        if (! $record) {
            return [
                'success' => false,
                'error' => 'No active verification code found for this email. Please request a new code.',
            ];
        }

        if ($record->isVerified()) {
            return [
                'success' => false,
                'error' => 'This verification code has already been verified. Please proceed with changing your password.',
            ];
        }

        if ($record->hasExceededMaxAttempts()) {
            return [
                'success' => false,
                'error' => 'This verification code has exceeded the maximum number of allowed attempts. Please request a new code.',
            ];
        }

        if ($record->isExpired()) {
            return [
                'success' => false,
                'error' => 'This verification code has expired. Please request a new code.',
            ];
        }

        // Validate code using constant-time Hash check
        if (! Hash::check($cleanCode, $record->code_hash)) {
            $record->increment('attempts');
            $remaining = max(0, $record->max_attempts - $record->attempts);

            if ($remaining === 0) {
                $record->update(['expires_at' => Carbon::now()]);

                return [
                    'success' => false,
                    'error' => 'Invalid verification code. Maximum attempts exceeded. Please request a new code.',
                ];
            }

            return [
                'success' => false,
                'error' => "Invalid verification code. You have {$remaining} ".($remaining === 1 ? 'attempt' : 'attempts').' remaining.',
            ];
        }

        // OTP is valid: grant a short-lived, cryptographically secure reset authorization token
        $resetToken = Str::random(64);

        $record->update([
            'verified_at' => Carbon::now(),
            'reset_token' => $resetToken,
            'reset_token_expires_at' => Carbon::now()->addMinutes(self::RESET_TOKEN_EXPIRY_MINUTES),
        ]);

        $user = User::query()->where('email', $normalizedEmail)->first();
        if ($user) {
            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'auth.password_reset_otp_verified',
                'auditable' => $user,
                'description' => "Password reset OTP successfully verified for {$user->email}",
                'new_values' => ['ip_address' => $ip],
            ]);
        }

        return [
            'success' => true,
            'reset_token' => $resetToken,
            'email' => $normalizedEmail,
        ];
    }

    /**
     * Validate an existing reset authorization token.
     */
    public function validateResetToken(?string $email, ?string $token): ?PasswordResetOtp
    {
        if (empty($email) || empty($token)) {
            return null;
        }

        $normalizedEmail = Str::lower(trim($email));

        /** @var PasswordResetOtp|null $record */
        $record = PasswordResetOtp::query()
            ->where('email', $normalizedEmail)
            ->where('reset_token', $token)
            ->first();

        if (! $record || ! $record->isValidResetToken($token)) {
            return null;
        }

        return $record;
    }

    /**
     * Reset the user's password using the verified reset authorization token.
     *
     * @return array{success: bool, error?: string, message?: string}
     */
    public function resetPassword(string $email, string $token, string $newPassword): array
    {
        $normalizedEmail = Str::lower(trim($email));

        $otpRecord = $this->validateResetToken($normalizedEmail, $token);

        if (! $otpRecord) {
            return [
                'success' => false,
                'error' => 'Your password reset authorization has expired or is invalid. Please request a new verification code.',
            ];
        }

        /** @var User|null $user */
        $user = User::query()->where('email', $normalizedEmail)->first();

        if (! $user) {
            return [
                'success' => false,
                'error' => 'Unable to locate account associated with this email address.',
            ];
        }

        return DB::transaction(function () use ($user, $otpRecord, $newPassword) {
            // Update password (auto-hashed by User model casts or explicit Hash)
            $user->password = Hash::make($newPassword);
            $user->setRememberToken(Str::random(60));
            $user->save();

            // Invalidate the OTP and token immediately to prevent replay attacks
            $otpRecord->update([
                'used_at' => Carbon::now(),
                'reset_token' => null,
                'reset_token_expires_at' => Carbon::now(),
            ]);

            // Invalidate any other leftover OTP records for this email
            PasswordResetOtp::query()
                ->where('email', $user->email)
                ->whereNull('used_at')
                ->update(['expires_at' => Carbon::now()]);

            // Revoke active sessions for this user
            try {
                DB::table('sessions')->where('user_id', $user->id)->delete();
            } catch (\Throwable) {
                // Ignore if session table is not in database driver mode
            }

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'auth.password_reset',
                'auditable' => $user,
                'description' => "Password successfully reset via OTP verification for {$user->email}",
            ]);

            return [
                'success' => true,
                'message' => 'Your password has been changed successfully. You may now sign in with your new password.',
            ];
        });
    }

    /**
     * Resend an OTP, respecting the 60-second cooldown period.
     *
     * @return array{status: string, email: string, message: string, seconds_remaining?: int}
     */
    public function resendOtp(string $email, ?string $ip = null, ?string $userAgent = null): array
    {
        return $this->sendOtp($email, $ip, $userAgent);
    }
}
