<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\EmailVerificationOtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Inertia;
use Inertia\Response;

class EmailVerificationOtpController extends Controller
{
    public function __construct(
        protected EmailVerificationOtpService $otpService,
    ) {}

    /**
     * Display the email verification OTP screen.
     */
    public function show(Request $request): Response|RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return redirect()->intended(route('dashboard', absolute: false));
        }

        // If user has no active, unexpired OTP challenge, generate and dispatch one automatically
        if (! $this->otpService->hasActiveOtp($user)) {
            try {
                $this->otpService->sendOtp($user, $request->ip(), $request->userAgent());
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $cooldownSeconds = $this->otpService->resendCooldownSeconds($user);

        return Inertia::render('auth/verify-email', [
            'email' => $user->email,
            'maskedEmail' => EmailVerificationOtpService::maskEmail($user->email),
            'status' => $request->session()->get('status'),
            'cooldownSeconds' => $cooldownSeconds,
        ]);
    }

    /**
     * Verify the submitted 6-digit OTP code.
     */
    public function verify(Request $request): RedirectResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            if ($request->wantsJson()) {
                return response()->json([
                    'status' => 'already_verified',
                    'redirect' => route('dashboard', absolute: false),
                ]);
            }

            return redirect()->intended(route('dashboard', absolute: false));
        }

        $request->validate([
            'code' => ['required', 'string', 'digits:6'],
        ], [
            'code.required' => 'Please enter the 6-digit verification code.',
            'code.digits' => 'The verification code must be exactly 6 digits.',
        ]);

        $throttleKey = 'verify-email-otp:'.$user->id.'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 10)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => "Too many verification attempts. Please wait {$seconds} seconds.",
                ], 429);
            }

            return back()->withErrors([
                'code' => "Too many verification attempts. Please wait {$seconds} seconds.",
            ]);
        }

        RateLimiter::hit($throttleKey, 60);

        $result = $this->otpService->verifyOtp($user, (string) $request->input('code'), $request->ip());

        if (! $result['success']) {
            $errorMessage = $result['error'] ?? 'Invalid or expired verification code.';

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => $errorMessage,
                ], 422);
            }

            return back()->withErrors([
                'code' => $errorMessage,
            ]);
        }

        RateLimiter::clear($throttleKey);

        if ($request->wantsJson()) {
            return response()->json([
                'status' => 'verified',
                'redirect' => route('dashboard', absolute: false),
            ]);
        }

        return redirect()->intended(route('dashboard', absolute: false).'?verified=1')
            ->with('status', 'Your email address has been verified successfully.');
    }

    /**
     * Resend a fresh 6-digit verification code.
     */
    public function resend(Request $request): RedirectResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            if ($request->wantsJson()) {
                return response()->json([
                    'status' => 'already_verified',
                    'redirect' => route('dashboard', absolute: false),
                ]);
            }

            return redirect()->intended(route('dashboard', absolute: false));
        }

        $throttleKey = 'resend-email-otp:'.$user->id.'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => "Too many requests. Please wait {$seconds} seconds.",
                ], 429);
            }

            return back()->withErrors([
                'resend' => "Too many requests. Please wait {$seconds} seconds.",
            ]);
        }

        RateLimiter::hit($throttleKey, 60);

        try {
            $result = $this->otpService->sendOtp($user, $request->ip(), $request->userAgent());
        } catch (\Throwable $e) {
            report($e);

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => 'Unable to send verification email. Please try again shortly.',
                ], 500);
            }

            return back()->withErrors([
                'resend' => 'Unable to send verification email. Please try again shortly.',
            ]);
        }

        if ($result['status'] === 'cooldown') {
            if ($request->wantsJson()) {
                return response()->json([
                    'message' => $result['message'],
                    'seconds_remaining' => $result['seconds_remaining'] ?? 0,
                ], 429);
            }

            return back()->withErrors([
                'resend' => $result['message'],
            ]);
        }

        if ($request->wantsJson()) {
            return response()->json([
                'status' => 'sent',
                'message' => $result['message'],
                'cooldown_seconds' => $result['cooldown_seconds'] ?? 60,
            ]);
        }

        return back()->with('status', $result['message']);
    }
}
