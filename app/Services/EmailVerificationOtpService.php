<?php

namespace App\Services;

use App\Mail\EmailVerificationOtpMail;
use App\Models\AuditLog;
use App\Models\EmailVerificationOtp;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class EmailVerificationOtpService
{
    /**
     * Cooldown in seconds between OTP requests for the same user.
     */
    public const RESEND_COOLDOWN_SECONDS = 60;

    /**
     * Expiration duration in minutes for OTP codes.
     */
    public const OTP_EXPIRY_MINUTES = 5;

    /**
     * Maximum number of verification attempts allowed per challenge.
     */
    public const MAX_ATTEMPTS = 5;

    /**
     * Request and dispatch a new email verification OTP to the user.
     *
     * @return array{status: string, message: string, cooldown_seconds?: int, seconds_remaining?: int}
     */
    public function sendOtp(User $user, ?string $ip = null, ?string $userAgent = null): array
    {
        if ($user->hasVerifiedEmail()) {
            return [
                'status' => 'already_verified',
                'message' => 'Your email address is already verified.',
            ];
        }

        // Check for active cooldown on recent OTP requests for this user
        $recentOtp = EmailVerificationOtp::query()
            ->where('user_id', $user->id)
            ->latest('id')
            ->first();

        if ($recentOtp && $recentOtp->secondsRemainingForCooldown(self::RESEND_COOLDOWN_SECONDS) > 0) {
            $secondsRemaining = $recentOtp->secondsRemainingForCooldown(self::RESEND_COOLDOWN_SECONDS);

            return [
                'status' => 'cooldown',
                'seconds_remaining' => $secondsRemaining,
                'message' => "Please wait {$secondsRemaining} seconds before requesting a new verification code.",
            ];
        }

        return DB::transaction(function () use ($user, $ip, $userAgent): array {
            // Invalidate any previous unverified OTPs for this user
            EmailVerificationOtp::query()
                ->where('user_id', $user->id)
                ->whereNull('verified_at')
                ->update(['expires_at' => Carbon::now()]);

            // Generate cryptographically secure 6-digit random code
            $otp = sprintf('%06d', random_int(100000, 999999));

            // Store securely hashed code
            $otpRecord = EmailVerificationOtp::create([
                'user_id' => $user->id,
                'email' => Str::lower(trim($user->email)),
                'code_hash' => Hash::make($otp),
                'attempts' => 0,
                'max_attempts' => self::MAX_ATTEMPTS,
                'expires_at' => Carbon::now()->addMinutes(self::OTP_EXPIRY_MINUTES),
                'ip_address' => $ip,
                'user_agent' => $userAgent,
            ]);

            // Send branded OTP email
            Mail::to($user->email)->send(new EmailVerificationOtpMail($otp, $user, self::OTP_EXPIRY_MINUTES));

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'auth.email_verification_otp_sent',
                'auditable' => $user,
                'description' => "Email verification code sent to {$user->email}",
                'new_values' => [
                    'ip_address' => $ip,
                    'otp_id' => $otpRecord->id,
                ],
            ]);

            return [
                'status' => 'sent',
                'message' => 'A new 6-digit verification code has been sent to your email.',
                'cooldown_seconds' => self::RESEND_COOLDOWN_SECONDS,
            ];
        });
    }

    /**
     * Verify the provided OTP code for the user.
     *
     * @return array{success: bool, error?: string, already_verified?: bool}
     */
    public function verifyOtp(User $user, string $code, ?string $ip = null): array
    {
        if ($user->hasVerifiedEmail()) {
            return [
                'success' => true,
                'already_verified' => true,
            ];
        }

        $cleanCode = trim($code);

        // Fetch the latest unverified OTP challenge for this user
        $otp = EmailVerificationOtp::query()
            ->where('user_id', $user->id)
            ->whereNull('verified_at')
            ->latest('id')
            ->first();

        if (! $otp || $otp->isExpired()) {
            return [
                'success' => false,
                'error' => 'The verification code has expired. Please request a new code.',
            ];
        }

        if ($otp->hasExceededMaxAttempts()) {
            return [
                'success' => false,
                'error' => 'Too many failed attempts. This verification code has been locked. Please request a new code.',
            ];
        }

        // Increment attempts count
        $otp->increment('attempts');

        // Check if code matches
        if (! Hash::check($cleanCode, $otp->code_hash)) {
            if ($otp->attempts >= $otp->max_attempts) {
                $otp->update(['expires_at' => Carbon::now()]);

                AuditLog::record([
                    'user_id' => $user->id,
                    'action' => 'auth.email_verification_otp_locked',
                    'auditable' => $user,
                    'description' => "Email verification code locked after {$otp->max_attempts} failed attempts for {$user->email}",
                    'new_values' => ['ip_address' => $ip],
                ]);

                return [
                    'success' => false,
                    'error' => 'Too many failed attempts. This verification code has been locked. Please request a new code.',
                ];
            }

            $remaining = $otp->max_attempts - $otp->attempts;

            return [
                'success' => false,
                'error' => "The verification code entered is incorrect. You have {$remaining} ".($remaining === 1 ? 'attempt' : 'attempts').' remaining.',
            ];
        }

        // Successfully verified
        return DB::transaction(function () use ($otp, $user, $ip): array {
            $otp->update(['verified_at' => Carbon::now()]);

            if ($user->markEmailAsVerified()) {
                event(new Verified($user));
            }

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'auth.email_verified',
                'auditable' => $user,
                'description' => "Email address {$user->email} verified successfully via OTP",
                'new_values' => ['ip_address' => $ip, 'otp_id' => $otp->id],
            ]);

            return [
                'success' => true,
            ];
        });
    }

    /**
     * Get remaining cooldown seconds for a user before they can resend.
     */
    public function resendCooldownSeconds(User $user): int
    {
        $recentOtp = EmailVerificationOtp::query()
            ->where('user_id', $user->id)
            ->latest('id')
            ->first();

        return $recentOtp ? $recentOtp->secondsRemainingForCooldown(self::RESEND_COOLDOWN_SECONDS) : 0;
    }

    /**
     * Check if the user has an active, valid OTP challenge.
     */
    public function hasActiveOtp(User $user): bool
    {
        return EmailVerificationOtp::query()
            ->where('user_id', $user->id)
            ->whereNull('verified_at')
            ->where('expires_at', '>', Carbon::now())
            ->where('attempts', '<', self::MAX_ATTEMPTS)
            ->exists();
    }

    /**
     * Mask an email address for privacy-conscious display.
     * E.g., john.doe@example.com -> j***e@example.com
     */
    public static function maskEmail(string $email): string
    {
        $parts = explode('@', trim($email));
        if (count($parts) !== 2) {
            return $email;
        }

        [$name, $domain] = $parts;
        $length = mb_strlen($name);

        if ($length <= 2) {
            $maskedName = mb_substr($name, 0, 1).'*';
        } elseif ($length <= 4) {
            $maskedName = mb_substr($name, 0, 1).'**'.mb_substr($name, -1);
        } else {
            $maskedName = mb_substr($name, 0, 1).str_repeat('*', min(5, $length - 2)).mb_substr($name, -1);
        }

        return $maskedName.'@'.$domain;
    }
}
