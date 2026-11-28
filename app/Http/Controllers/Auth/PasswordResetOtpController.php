<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\PasswordResetOtpRequestRequest;
use App\Http\Requests\Auth\ResetPasswordWithOtpRequest;
use App\Http\Requests\Auth\VerifyPasswordResetOtpRequest;
use App\Models\PasswordResetOtp;
use App\Services\PasswordResetOtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetOtpController extends Controller
{
    public function __construct(
        protected PasswordResetOtpService $otpService,
    ) {}

    /**
     * Display the initial Forgot Password request view.
     */
    public function create(Request $request): Response
    {
        return Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
            'initialEmail' => $request->session()->get('password_reset_email'),
        ]);
    }

    /**
     * Handle the request to generate and dispatch an OTP code.
     */
    public function sendOtp(PasswordResetOtpRequestRequest $request): RedirectResponse|JsonResponse
    {
        $email = Str::lower(trim($request->validated('email')));
        $throttleKey = 'send-otp:'.$email.'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => "Too many attempts. Please try again in {$seconds} seconds.",
                ], 429);
            }

            return back()->withInput($request->only('email'))->withErrors([
                'email' => "Too many verification code requests. Please wait {$seconds} seconds.",
            ]);
        }

        RateLimiter::hit($throttleKey, 60);

        $result = $this->otpService->sendOtp($email, $request->ip(), $request->userAgent());

        if ($result['status'] === 'cooldown') {
            if ($request->wantsJson()) {
                return response()->json([
                    'message' => $result['message'],
                    'seconds_remaining' => $result['seconds_remaining'] ?? 0,
                ], 429);
            }

            return back()->withInput($request->only('email'))->withErrors([
                'email' => $result['message'],
            ]);
        }

        // Store target email in session for multi-step continuity
        $request->session()->put('password_reset_email', $email);

        if ($request->wantsJson()) {
            return response()->json([
                'status' => 'sent',
                'message' => $result['message'],
                'email' => $email,
            ]);
        }

        return redirect()->route('password.otp.show', ['email' => $email])
            ->with('status', $result['message']);
    }

    /**
     * Display the OTP verification code input page.
     */
    public function showVerifyOtp(Request $request): Response|RedirectResponse
    {
        $email = $request->query('email') ?? $request->session()->get('password_reset_email');

        if (empty($email)) {
            return redirect()->route('password.request')
                ->withErrors(['email' => 'Please enter your email address to receive a verification code.']);
        }

        $email = Str::lower(trim($email));

        // Calculate remaining cooldown if an OTP was recently sent
        $recentOtp = PasswordResetOtp::query()
            ->where('email', $email)
            ->latest('id')
            ->first();

        $cooldownSeconds = $recentOtp ? $recentOtp->secondsRemainingForCooldown(PasswordResetOtpService::RESEND_COOLDOWN_SECONDS) : 0;

        return Inertia::render('auth/verify-otp', [
            'email' => $email,
            'status' => $request->session()->get('status'),
            'cooldownSeconds' => $cooldownSeconds,
        ]);
    }

    /**
     * Validate the submitted OTP code.
     */
    public function verifyOtp(VerifyPasswordResetOtpRequest $request): RedirectResponse|JsonResponse
    {
        $email = Str::lower(trim($request->validated('email')));
        $code = trim($request->validated('code'));
        $throttleKey = 'verify-otp:'.$email.'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 10)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => "Too many attempts. Please try again in {$seconds} seconds.",
                ], 429);
            }

            return back()->withErrors([
                'code' => "Too many verification attempts. Please wait {$seconds} seconds.",
            ]);
        }

        RateLimiter::hit($throttleKey, 60);

        $result = $this->otpService->verifyOtp($email, $code, $request->ip());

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

        $resetToken = $result['reset_token'] ?? '';

        // Store verified reset token in session
        $request->session()->put('password_reset_email', $email);
        $request->session()->put('password_reset_token', $resetToken);

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'email' => $email,
                'token' => $resetToken,
            ]);
        }

        return redirect()->route('password.reset', [
            'email' => $email,
            'token' => $resetToken,
        ])->with('status', 'Verification code confirmed. You may now create your new password.');
    }

    /**
     * Resend an OTP code to the requested email address.
     */
    public function resendOtp(PasswordResetOtpRequestRequest $request): RedirectResponse|JsonResponse
    {
        $email = Str::lower(trim($request->validated('email')));
        $throttleKey = 'resend-otp:'.$email.'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => "Too many attempts. Please wait {$seconds} seconds.",
                ], 429);
            }

            return back()->withErrors([
                'resend' => "Too many code requests. Please wait {$seconds} seconds.",
            ]);
        }

        RateLimiter::hit($throttleKey, 60);

        $result = $this->otpService->resendOtp($email, $request->ip(), $request->userAgent());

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
                'message' => 'A new 6-digit verification code has been dispatched.',
            ]);
        }

        return back()->with('status', 'A new 6-digit verification code has been dispatched to your email.');
    }

    /**
     * Display the Change Password page (strictly protected by server-side reset token validation).
     */
    public function showResetPassword(Request $request, ?string $token = null): Response|RedirectResponse
    {
        $token = $token ?? $request->query('token') ?? $request->session()->get('password_reset_token');
        $email = $request->query('email') ?? $request->session()->get('password_reset_email');

        $otpRecord = $this->otpService->validateResetToken($email, $token);

        if (! $otpRecord) {
            return redirect()->route('password.request')
                ->withErrors([
                    'email' => 'Password reset authorization has expired or is invalid. Please request a new verification code.',
                ]);
        }

        return Inertia::render('auth/reset-password', [
            'email' => (string) $email,
            'token' => (string) $token,
            'status' => $request->session()->get('status'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    /**
     * Process the new password submission and invalidate the OTP.
     */
    public function resetPassword(ResetPasswordWithOtpRequest $request): RedirectResponse|JsonResponse
    {
        $email = Str::lower(trim($request->validated('email')));
        $token = $request->validated('token');
        $newPassword = $request->validated('password');

        $result = $this->otpService->resetPassword($email, $token, $newPassword);

        if (! $result['success']) {
            $errorMessage = $result['error'] ?? 'Unable to reset password.';

            if ($request->wantsJson()) {
                return response()->json([
                    'message' => $errorMessage,
                ], 422);
            }

            return back()->withErrors([
                'password' => $errorMessage,
            ]);
        }

        // Clean up session tokens
        $request->session()->forget(['password_reset_email', 'password_reset_token']);

        $successMessage = $result['message'] ?? 'Your password has been reset successfully.';

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => $successMessage,
            ]);
        }

        return redirect()->route('login')
            ->with('status', $successMessage);
    }
}
