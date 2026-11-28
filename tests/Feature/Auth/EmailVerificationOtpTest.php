<?php

use App\Mail\EmailVerificationOtpMail;
use App\Models\EmailVerificationOtp;
use App\Models\PasswordResetOtp;
use App\Models\User;
use App\Services\EmailVerificationOtpService;
use Illuminate\Auth\Events\Verified;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;

uses(RefreshDatabase::class);

test('email verification screen renders and automatically dispatches OTP if no active challenge exists', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create([
        'email' => 'guest.verify@example.test',
    ]);

    $response = $this->actingAs($user)->get(route('verification.notice'));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('auth/verify-email')
        ->has('email')
        ->has('maskedEmail')
        ->has('cooldownSeconds')
    );

    Mail::assertSent(EmailVerificationOtpMail::class, function ($mail) use ($user) {
        return $mail->hasTo($user->email) && strlen($mail->otp) === 6;
    });

    expect(EmailVerificationOtp::where('user_id', $user->id)->count())->toBe(1);
});

test('successful OTP verification marks user email as verified and fires Verified event', function () {
    Event::fake();
    Mail::fake();

    $user = User::factory()->unverified()->create();
    $service = app(EmailVerificationOtpService::class);
    $service->sendOtp($user);

    $otpRecord = EmailVerificationOtp::where('user_id', $user->id)->firstOrFail();
    $rawCode = '654321';
    $otpRecord->update(['code_hash' => Hash::make($rawCode)]);

    $response = $this->actingAs($user)->post(route('verification.otp.verify'), [
        'code' => $rawCode,
    ]);

    $response->assertRedirect(route('dashboard', absolute: false).'?verified=1');
    Event::assertDispatched(Verified::class);

    $freshUser = $user->fresh();
    expect($freshUser->hasVerifiedEmail())->toBeTrue()
        ->and($freshUser->email_verified_at)->not->toBeNull();

    expect($otpRecord->fresh()->isVerified())->toBeTrue();
});

test('incorrect OTP fails, increments attempts, and informs user of remaining attempts', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create();
    $service = app(EmailVerificationOtpService::class);
    $service->sendOtp($user);

    $response = $this->actingAs($user)->post(route('verification.otp.verify'), [
        'code' => '000000',
    ]);

    $response->assertSessionHasErrors(['code']);
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();

    $otpRecord = EmailVerificationOtp::where('user_id', $user->id)->firstOrFail();
    expect($otpRecord->attempts)->toBe(1);
});

test('expired OTP cannot be used to verify email', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create();
    $rawCode = '112233';

    EmailVerificationOtp::create([
        'user_id' => $user->id,
        'email' => $user->email,
        'code_hash' => Hash::make($rawCode),
        'attempts' => 0,
        'max_attempts' => 5,
        'expires_at' => Carbon::now()->subMinute(),
    ]);

    $response = $this->actingAs($user)->post(route('verification.otp.verify'), [
        'code' => $rawCode,
    ]);

    $response->assertSessionHasErrors(['code']);
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});

test('attempt limit locks the verification challenge after 5 failed attempts', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create();
    $rawCode = '777888';

    $otp = EmailVerificationOtp::create([
        'user_id' => $user->id,
        'email' => $user->email,
        'code_hash' => Hash::make($rawCode),
        'attempts' => 4,
        'max_attempts' => 5,
        'expires_at' => Carbon::now()->addMinutes(4),
    ]);

    // 5th failed attempt
    $response = $this->actingAs($user)->post(route('verification.otp.verify'), [
        'code' => '000000',
    ]);

    $response->assertSessionHasErrors(['code']);
    expect($otp->fresh()->isExpired())->toBeTrue()
        ->and($otp->fresh()->attempts)->toBe(5);

    // Even if user now submits correct code, challenge is locked
    $responseAfterLock = $this->actingAs($user)->post(route('verification.otp.verify'), [
        'code' => $rawCode,
    ]);

    $responseAfterLock->assertSessionHasErrors(['code']);
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});

test('resend cooldown prevents premature code generation within 60 seconds', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create();
    $service = app(EmailVerificationOtpService::class);
    $service->sendOtp($user);

    // Immediately try to resend
    $response = $this->actingAs($user)->post(route('verification.otp.resend'));

    $response->assertSessionHasErrors(['resend']);
    expect(EmailVerificationOtp::where('user_id', $user->id)->count())->toBe(1);
});

test('resending code after cooldown invalidates previous challenge and dispatches fresh OTP', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create();
    $oldOtp = EmailVerificationOtp::create([
        'user_id' => $user->id,
        'email' => $user->email,
        'code_hash' => Hash::make('111111'),
        'attempts' => 0,
        'max_attempts' => 5,
        'expires_at' => Carbon::now()->addMinutes(3),
    ]);
    $oldOtp->timestamps = false;
    $oldOtp->created_at = Carbon::now()->subSeconds(65);
    $oldOtp->save();

    $response = $this->actingAs($user)->post(route('verification.otp.resend'));

    $response->assertSessionHas('status');
    expect($oldOtp->fresh()->isExpired())->toBeTrue();

    $latestOtp = EmailVerificationOtp::where('user_id', $user->id)->latest('id')->firstOrFail();
    expect($latestOtp->id)->not->toBe($oldOtp->id)
        ->and($latestOtp->isExpired())->toBeFalse();
});

test('unauthenticated users cannot view or verify OTP', function () {
    $this->get(route('verification.notice'))
        ->assertRedirect(route('login'));

    $this->post(route('verification.otp.verify'), ['code' => '123456'])
        ->assertRedirect(route('login'));

    $this->post(route('verification.otp.resend'))
        ->assertRedirect(route('login'));
});

test('cross-user verification attempts cannot verify another user email', function () {
    Mail::fake();

    $victim = User::factory()->unverified()->create(['email' => 'victim@example.test']);
    $attacker = User::factory()->unverified()->create(['email' => 'attacker@example.test']);

    $rawCode = '987654';
    EmailVerificationOtp::create([
        'user_id' => $victim->id,
        'email' => $victim->email,
        'code_hash' => Hash::make($rawCode),
        'attempts' => 0,
        'max_attempts' => 5,
        'expires_at' => Carbon::now()->addMinutes(5),
    ]);

    // Attacker tries to submit victim's OTP
    $response = $this->actingAs($attacker)->post(route('verification.otp.verify'), [
        'code' => $rawCode,
    ]);

    $response->assertSessionHasErrors(['code']);
    expect($victim->fresh()->hasVerifiedEmail())->toBeFalse()
        ->and($attacker->fresh()->hasVerifiedEmail())->toBeFalse();
});

test('rate limiting blocks excessive verification attempts', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create();
    RateLimiter::clear('verify-email-otp:'.$user->id.'|127.0.0.1');

    for ($i = 0; $i < 10; $i++) {
        $this->actingAs($user)->post(route('verification.otp.verify'), [
            'code' => '123456',
        ]);
    }

    $response = $this->actingAs($user)->post(route('verification.otp.verify'), [
        'code' => '123456',
    ]);

    $response->assertSessionHasErrors(['code']);
    expect(session('errors')->first('code'))->toContain('Too many verification attempts');
});

test('mail delivery failure returns a user-friendly error without crashing', function () {
    $user = User::factory()->unverified()->create();

    // Mock Mail facade to throw an exception
    Mail::shouldReceive('to')->andThrow(new Exception('SMTP connection failure'));

    $response = $this->actingAs($user)->post(route('verification.otp.resend'));

    $response->assertSessionHasErrors(['resend']);
    expect(session('errors')->first('resend'))->toContain('Unable to send verification email');
});

test('protected application routes remain inaccessible until email is verified', function () {
    $user = User::factory()->unverified()->create();

    // Attempting to access dashboard redirects to verification notice
    $this->actingAs($user)->get(route('dashboard'))
        ->assertRedirect(route('verification.notice'));

    // Mark verified
    $user->markEmailAsVerified();

    // Now protected customer portal is accessible
    $this->actingAs($user->fresh())->get(route('customer.dashboard'))
        ->assertOk();
});

test('password-reset and email-verification OTP purposes are completely separate', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create(['email' => 'dual.purpose@example.test']);

    // Direction 1: Code only exists in password_reset_otps
    $passwordResetCode = '888999';
    PasswordResetOtp::create([
        'email' => $user->email,
        'code_hash' => Hash::make($passwordResetCode),
        'attempts' => 0,
        'max_attempts' => 5,
        'expires_at' => Carbon::now()->addMinutes(5),
    ]);

    // Submitting password reset code to email verification endpoint MUST fail
    $responseEmail = $this->actingAs($user)->post(route('verification.otp.verify'), [
        'code' => $passwordResetCode,
    ]);
    $responseEmail->assertSessionHasErrors(['code']);
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();

    // Direction 2: Code only exists in email_verification_otps
    $this->post(route('logout'));

    $emailOnlyCode = '444555';
    EmailVerificationOtp::create([
        'user_id' => $user->id,
        'email' => $user->email,
        'code_hash' => Hash::make($emailOnlyCode),
        'attempts' => 0,
        'max_attempts' => 5,
        'expires_at' => Carbon::now()->addMinutes(5),
    ]);

    // Submitting email verification code to password reset endpoint MUST fail
    $responsePassword = $this->post(route('password.otp.verify'), [
        'email' => $user->email,
        'code' => $emailOnlyCode,
    ]);
    $responsePassword->assertSessionHasErrors(['code']);
});
