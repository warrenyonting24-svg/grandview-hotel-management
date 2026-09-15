<?php

namespace App\Services;

use App\EmailOtpPurpose;
use App\Models\EmailOtp;
use App\Models\User;
use App\Notifications\EmailOtpNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use InvalidArgumentException;

class EmailOtpService
{
    public function issue(User $user, EmailOtpPurpose $purpose): EmailOtp
    {
        if (! $user->email_verified_at) {
            throw new InvalidArgumentException('Email OTPs require a verified email address.');
        }

        EmailOtp::query()
            ->where('user_id', $user->getKey())
            ->where('purpose', $purpose)
            ->whereNull('used_at')
            ->update(['used_at' => now()]);

        $code = (string) random_int(100000, 999999);
        $expiresInMinutes = (int) config('email_otp.expiration', 10);

        $otp = EmailOtp::query()->create([
            'user_id' => $user->getKey(),
            'purpose' => $purpose,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes($expiresInMinutes),
            'attempts' => 0,
        ]);

        Notification::send($user, new EmailOtpNotification($code, $expiresInMinutes));

        return $otp;
    }

    public function verify(User $user, EmailOtpPurpose $purpose, string $code): bool
    {
        return DB::transaction(function () use ($user, $purpose, $code): bool {
            $otp = EmailOtp::query()
                ->where('user_id', $user->getKey())
                ->where('purpose', $purpose)
                ->whereNull('used_at')
                ->where('expires_at', '>', now())
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $otp || $otp->attempts >= (int) config('email_otp.max_attempts', 5)) {
                return false;
            }

            $otp->increment('attempts');

            if (! Hash::check($code, $otp->code_hash)) {
                return false;
            }

            $otp->forceFill(['used_at' => now()])->save();

            return true;
        });
    }
}
