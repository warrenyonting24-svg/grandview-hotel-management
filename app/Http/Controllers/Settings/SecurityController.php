<?php

namespace App\Http\Controllers\Settings;

use App\EmailOtpPurpose;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\PasswordUpdateRequest;
use App\Services\EmailOtpService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;

class SecurityController extends Controller
{
    public function __construct(protected EmailOtpService $otpService) {}

    /**
     * Show the user's security settings page.
     */
    public function edit(Request $request): Response
    {
        $props = [
            'canManageTwoFactor' => true,
            'canManagePasskeys' => Features::canManagePasskeys(),
            'passkeys' => Features::canManagePasskeys()
                ? $request->user()
                    ->passkeys()
                    ->select(['id', 'name', 'credential', 'created_at', 'last_used_at'])
                    ->latest()
                    ->get()
                    ->map(fn ($passkey) => [
                        'id' => $passkey->id,
                        'name' => $passkey->name,
                        'authenticator' => $passkey->authenticator,
                        'created_at_diff' => $passkey->created_at->diffForHumans(),
                        'last_used_at_diff' => $passkey->last_used_at?->diffForHumans(),
                    ])
                    ->values()
                    ->all()
                : [],
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ];

        $props['twoFactorEnabled'] = $request->user()->two_factor_enabled;
        $props['securityOtpAction'] = $request->session()->get('security.otp.action');

        return Inertia::render('settings/security', $props);
    }

    /**
     * Update the user's password.
     */
    public function update(PasswordUpdateRequest $request): RedirectResponse
    {
        $request->user()->update([
            'password' => $request->password,
        ]);

        Auth::logoutOtherDevices($request->password);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Password updated.')]);

        return back();
    }

    public function enableTwoFactor(Request $request): RedirectResponse
    {
        return $this->beginTwoFactorChange($request, EmailOtpPurpose::EnableTwoFactor);
    }

    public function disableTwoFactor(Request $request): RedirectResponse
    {
        return $this->beginTwoFactorChange($request, EmailOtpPurpose::DisableTwoFactor);
    }

    public function verifyTwoFactor(Request $request): RedirectResponse
    {
        $purpose = EmailOtpPurpose::tryFrom((string) $request->session()->get('security.otp.action'));

        if (! in_array($purpose, [EmailOtpPurpose::EnableTwoFactor, EmailOtpPurpose::DisableTwoFactor], true)) {
            abort(403);
        }

        $request->validate(['code' => ['required', 'digits:6']]);

        if (! $this->otpService->verify($request->user(), $purpose, $request->string('code')->toString())) {
            throw ValidationException::withMessages([
                'code' => ['The verification code is invalid or expired.'],
            ]);
        }

        $request->user()->forceFill([
            'two_factor_enabled' => $purpose === EmailOtpPurpose::EnableTwoFactor,
        ])->save();

        $request->session()->forget('security.otp.action');

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $purpose === EmailOtpPurpose::EnableTwoFactor
                ? __('Two-step verification enabled.')
                : __('Two-step verification disabled.'),
        ]);

        return back();
    }

    public function resendTwoFactorCode(Request $request): RedirectResponse
    {
        $purpose = EmailOtpPurpose::tryFrom((string) $request->session()->get('security.otp.action'));

        if (! in_array($purpose, [EmailOtpPurpose::EnableTwoFactor, EmailOtpPurpose::DisableTwoFactor], true)) {
            abort(403);
        }

        $this->otpService->issue($request->user(), $purpose);

        return back()->with('status', 'A new verification code was sent.');
    }

    private function beginTwoFactorChange(Request $request, EmailOtpPurpose $purpose): RedirectResponse
    {
        if (! $request->user()->email_verified_at) {
            throw ValidationException::withMessages([
                'email' => ['Your email address must be verified before two-step verification can be enabled.'],
            ]);
        }

        if (($purpose === EmailOtpPurpose::EnableTwoFactor) === $request->user()->two_factor_enabled) {
            return back();
        }

        $request->session()->put('security.otp.action', $purpose->value);
        $this->otpService->issue($request->user(), $purpose);

        return back()->with('status', 'A verification code was sent to your email address.');
    }
}
