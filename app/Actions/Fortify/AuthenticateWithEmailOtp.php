<?php

namespace App\Actions\Fortify;

use App\EmailOtpPurpose;
use App\Services\EmailOtpService;
use Illuminate\Auth\Events\Failed;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\LoginRateLimiter;

class AuthenticateWithEmailOtp
{
    public function __construct(
        protected StatefulGuard $guard,
        protected LoginRateLimiter $limiter,
        protected EmailOtpService $otpService,
    ) {}

    public function handle(Request $request, callable $next): mixed
    {
        $user = call_user_func(Fortify::$authenticateUsingCallback, $request);

        if (! $user) {
            event(new Failed(config('fortify.guard'), null, [
                Fortify::username() => $request->{Fortify::username()},
                'password' => $request->password,
            ]));

            $this->limiter->increment($request);

            throw ValidationException::withMessages([
                Fortify::username() => [trans('auth.failed')],
            ]);
        }

        if ($user->two_factor_enabled) {
            if (! $user->email_verified_at) {
                $this->limiter->increment($request);

                throw ValidationException::withMessages([
                    Fortify::username() => [trans('auth.failed')],
                ]);
            }

            $this->otpService->issue($user, EmailOtpPurpose::Login);

            $request->session()->put([
                'login.id' => $user->getKey(),
                'login.remember' => $request->boolean('remember'),
            ]);

            return redirect()->route('two-factor.login');
        }

        $this->guard->login($user, $request->boolean('remember'));

        return $next($request);
    }
}
