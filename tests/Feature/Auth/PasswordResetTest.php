<?php

use App\Mail\PasswordResetOtpMail;
use App\Models\PasswordResetOtp;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

test('forgot password screen can be rendered', function () {
    $response = $this->get(route('password.request'));

    $response->assertOk();
});

test('otp is generated, hashed, and dispatched via email when requesting password reset', function () {
    Mail::fake();

    $user = User::factory()->create([
        'email' => 'guest@grandviewhotel.com',
    ]);

    $response = $this->post(route('password.email'), [
        'email' => $user->email,
    ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('password.otp.show', ['email' => $user->email]));

    // Assert mail was sent with 6-digit code
    Mail::assertSent(PasswordResetOtpMail::class, function (PasswordResetOtpMail $mail) use ($user) {
        return $mail->hasTo($user->email)
            && strlen($mail->code) === 6
            && ctype_digit($mail->code);
    });

    // Assert OTP database record exists with secure hash and proper defaults
    $otpRecord = PasswordResetOtp::query()
        ->where('email', $user->email)
        ->latest('id')
        ->first();

    expect($otpRecord)->not->toBeNull();
    expect($otpRecord->code_hash)->not->toBeNull();
    expect($otpRecord->attempts)->toBe(0);
    expect($otpRecord->max_attempts)->toBe(5);
    expect($otpRecord->expires_at->isFuture())->toBeTrue();
    expect($otpRecord->verified_at)->toBeNull();
    expect($otpRecord->used_at)->toBeNull();
});

test('requesting password reset for non-existent email returns generic confirmation without sending mail', function () {
    Mail::fake();

    $response = $this->post(route('password.email'), [
        'email' => 'unknown.account@grandviewhotel.com',
    ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('password.otp.show', ['email' => 'unknown.account@grandviewhotel.com']));

    Mail::assertNothingSent();

    $count = PasswordResetOtp::query()
        ->where('email', 'unknown.account@grandviewhotel.com')
        ->count();

    expect($count)->toBe(0);
});

test('requesting otp repeatedly within 60 seconds is throttled by cooldown', function () {
    Mail::fake();

    $user = User::factory()->create();

    // First request
    $this->post(route('password.email'), ['email' => $user->email])
        ->assertSessionHasNoErrors();

    // Immediate second request within 60 seconds must be throttled
    $response = $this->post(route('password.email'), ['email' => $user->email]);

    $response->assertSessionHasErrors('email');
    expect(session('errors')->first('email'))->toContain('Please wait');
});

test('otp verification screen can be rendered with valid email', function () {
    $response = $this->get(route('password.otp.show', ['email' => 'guest@grandviewhotel.com']));

    $response->assertOk();
});

test('otp verification screen redirects to forgot password if email is missing', function () {
    $response = $this->get(route('password.otp.show'));

    $response->assertRedirect(route('password.request'));
});

test('resending otp invalidates prior codes and generates a new code after cooldown', function () {
    Mail::fake();

    $user = User::factory()->create();

    // Request initial OTP
    $this->post(route('password.email'), ['email' => $user->email]);

    $initialOtp = PasswordResetOtp::query()->where('email', $user->email)->latest('id')->first();
    expect($initialOtp)->not->toBeNull();

    // Fast-forward past 60-second cooldown
    Carbon::setTestNow(now()->addSeconds(65));

    // Resend OTP
    $response = $this->post(route('password.otp.resend'), [
        'email' => $user->email,
    ]);

    $response->assertSessionHasNoErrors();

    $initialOtp->refresh();
    expect($initialOtp->expires_at->isPast())->toBeTrue(); // Prior code invalidated

    $newOtp = PasswordResetOtp::query()->where('email', $user->email)->latest('id')->first();
    expect($newOtp->id)->not->toBe($initialOtp->id);
    expect($newOtp->isExpired())->toBeFalse();

    Carbon::setTestNow(); // Reset time
});

test('entering incorrect otp increments attempt counter and reports remaining attempts', function () {
    $user = User::factory()->create();

    $otp = PasswordResetOtp::createForEmail($user->email, '123456', 5);

    $response = $this->post(route('password.otp.verify'), [
        'email' => $user->email,
        'code' => '999999',
    ]);

    $response->assertSessionHasErrors('code');
    expect(session('errors')->first('code'))->toContain('4 attempts remaining');

    $otp->refresh();
    expect($otp->attempts)->toBe(1);
});

test('exceeding maximum verification attempts locks and expires the otp', function () {
    $user = User::factory()->create();

    $otp = PasswordResetOtp::createForEmail($user->email, '123456', 5);
    $otp->update(['attempts' => 4]);

    // 5th attempt with wrong code
    $response = $this->post(route('password.otp.verify'), [
        'email' => $user->email,
        'code' => '999999',
    ]);

    $response->assertSessionHasErrors('code');
    expect(session('errors')->first('code'))->toContain('Maximum attempts exceeded');

    $otp->refresh();
    expect($otp->attempts)->toBe(5);
    expect($otp->expires_at->isPast())->toBeTrue();
});

test('expired otp cannot be verified', function () {
    $user = User::factory()->create();

    PasswordResetOtp::createForEmail($user->email, '123456', 5);

    // Fast-forward 6 minutes
    Carbon::setTestNow(now()->addMinutes(6));

    $response = $this->post(route('password.otp.verify'), [
        'email' => $user->email,
        'code' => '123456',
    ]);

    $response->assertSessionHasErrors('code');
    expect(session('errors')->first('code'))->toContain('expired');

    Carbon::setTestNow();
});

test('valid otp verification succeeds and issues a short-lived reset token', function () {
    $user = User::factory()->create();

    $otp = PasswordResetOtp::createForEmail($user->email, '654321', 5);

    $response = $this->post(route('password.otp.verify'), [
        'email' => $user->email,
        'code' => '654321',
    ]);

    $otp->refresh();

    expect($otp->isVerified())->toBeTrue();
    expect($otp->reset_token)->not->toBeNull();
    expect(strlen($otp->reset_token))->toBe(64);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('password.reset', [
            'email' => $user->email,
            'token' => $otp->reset_token,
        ]));
});

test('reset password screen cannot be accessed without valid verified token', function () {
    // Attempting to visit directly with bogus or empty token
    $response = $this->get(route('password.reset', ['token' => 'invalid-token', 'email' => 'anyone@example.com']));

    $response
        ->assertRedirect(route('password.request'))
        ->assertSessionHasErrors('email');
});

test('reset password screen can be rendered with valid verified token', function () {
    $user = User::factory()->create();

    $otp = PasswordResetOtp::createForEmail($user->email, '123456', 5);
    $token = $otp->markVerified();

    $response = $this->get(route('password.reset', [
        'email' => $user->email,
        'token' => $token,
    ]));

    $response->assertOk();
});

test('password can be reset with valid token and invalidates the otp', function () {
    $user = User::factory()->create([
        'password' => Hash::make('OldPassword123!'),
    ]);

    $otp = PasswordResetOtp::createForEmail($user->email, '123456', 5);
    $token = $otp->markVerified();

    $response = $this->post(route('password.update'), [
        'email' => $user->email,
        'token' => $token,
        'password' => 'NewPassword999!',
        'password_confirmation' => 'NewPassword999!',
    ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('login'));

    $user->refresh();
    expect(Hash::check('NewPassword999!', $user->password))->toBeTrue();

    $otp->refresh();
    expect($otp->isUsed())->toBeTrue();
    expect($otp->reset_token)->toBeNull();
});

test('password reset token cannot be reused', function () {
    $user = User::factory()->create([
        'password' => Hash::make('OldPassword123!'),
    ]);

    $otp = PasswordResetOtp::createForEmail($user->email, '123456', 5);
    $token = $otp->markVerified();

    // First reset succeeds
    $this->post(route('password.update'), [
        'email' => $user->email,
        'token' => $token,
        'password' => 'NewPassword999!',
        'password_confirmation' => 'NewPassword999!',
    ])->assertSessionHasNoErrors();

    // Second reset attempt with same token must fail
    $secondAttempt = $this->post(route('password.update'), [
        'email' => $user->email,
        'token' => $token,
        'password' => 'AnotherPassword123!',
        'password_confirmation' => 'AnotherPassword123!',
    ]);

    $secondAttempt->assertSessionHasErrors('password');
});

test('user can log in with new password and old password no longer works', function () {
    $user = User::factory()->create([
        'password' => Hash::make('GrandviewOld2024!'),
    ]);

    $otp = PasswordResetOtp::createForEmail($user->email, '112233', 5);
    $token = $otp->markVerified();

    $this->post(route('password.update'), [
        'email' => $user->email,
        'token' => $token,
        'password' => 'GrandviewNew2026!',
        'password_confirmation' => 'GrandviewNew2026!',
    ])->assertSessionHasNoErrors()->assertRedirect(route('login'));

    // Old password must fail
    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'GrandviewOld2024!',
    ])->assertSessionHasErrors('email');

    // New password must succeed
    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'GrandviewNew2026!',
    ])->assertRedirect(route('customer.dashboard'));
});
