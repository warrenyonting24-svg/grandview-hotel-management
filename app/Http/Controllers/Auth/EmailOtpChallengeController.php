<?php

namespace App\Http\Controllers\Auth;

use App\EmailOtpPurpose;
use App\Models\User;
use App\Services\EmailOtpService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EmailOtpChallengeController
{
    public function __construct(protected EmailOtpService $otpService) {}

    public function create(Request $request): Response|RedirectResponse
    {
        $user = $this->challengedUser($request);

        if (! $user) {
            return to_route('login');
        }

        return Inertia::render('auth/two-factor-challenge', [
            'maskedEmail' => $this->maskEmail($user->email),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate(['code' => ['required', 'digits:6']]);
        $user = $this->challengedUser($request);

        if (! $user || ! $this->otpService->verify($user, EmailOtpPurpose::Login, $request->string('code')->toString())) {
            throw ValidationException::withMessages([
                'code' => ['The verification code is invalid or expired.'],
            ]);
        }

        Auth::guard('web')->login($user, $request->session()->pull('login.remember', false));
        $request->session()->forget('login.id');
        $request->session()->regenerate();

        return to_route('dashboard');
    }

    public function resend(Request $request): RedirectResponse
    {
        $user = $this->challengedUser($request);

        if (! $user) {
            return to_route('login');
        }

        $this->otpService->issue($user, EmailOtpPurpose::Login);

        return back()->with('status', 'A new verification code was sent.');
    }

    private function challengedUser(Request $request): ?User
    {
        $id = $request->session()->get('login.id');

        if (! $id) {
            return null;
        }

        $user = User::query()->whereKey($id)->first();

        return $user?->two_factor_enabled && $user->email_verified_at ? $user : null;
    }

    private function maskEmail(string $email): string
    {
        [$local, $domain] = explode('@', $email, 2);

        return substr($local, 0, 1).'***@'.$domain;
    }
}
