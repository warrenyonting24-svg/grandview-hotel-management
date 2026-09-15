<?php

use App\EmailOtpPurpose;
use App\Models\EmailOtp;
use App\Models\User;
use App\Notifications\EmailOtpNotification;
use App\Services\EmailOtpService;
use App\UserRole;
use Illuminate\Support\Facades\Notification;

function loginOtpCodeFor(User $user): string
{
    $code = null;

    Notification::assertSentTo($user, EmailOtpNotification::class, function (EmailOtpNotification $notification) use (&$code): bool {
        $code = $notification->code;

        return true;
    });

    return $code;
}

test('a non two-step user logs in without an otp', function () {
    Notification::fake();
    $user = User::factory()->create();

    $response = $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect(route('dashboard', absolute: false));
    Notification::assertNotSentTo($user, EmailOtpNotification::class);
});

test('an enabled user receives an email otp without being authenticated', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();

    $response = $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('two-factor.login'));
    $this->assertGuest();
    Notification::assertSentTo($user, EmailOtpNotification::class);
    expect(EmailOtp::query()->where('user_id', $user->id)->where('purpose', EmailOtpPurpose::Login)->exists())->toBeTrue();
});

test('an enabled user cannot access protected routes before otp verification', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();

    $this->post(route('login'), ['email' => $user->email, 'password' => 'password']);

    $this->get(route('dashboard'))->assertRedirect(route('login'));
});

test('a correct otp completes login and a used otp cannot be reused', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();

    $this->post(route('login'), ['email' => $user->email, 'password' => 'password']);
    $code = loginOtpCodeFor($user);

    $this->post(route('two-factor.login.store'), ['code' => $code])->assertRedirect(route('dashboard'));
    $this->assertAuthenticatedAs($user);

    $this->post(route('logout'));
    $this->withSession(['login.id' => $user->id])->post(route('two-factor.login.store'), ['code' => $code])->assertSessionHasErrors('code');
});

test('an incorrect or expired otp is rejected', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();

    $this->post(route('login'), ['email' => $user->email, 'password' => 'password']);
    loginOtpCodeFor($user);

    $this->withSession(['login.id' => $user->id])
        ->post(route('two-factor.login.store'), ['code' => '000000'])
        ->assertSessionHasErrors('code');

    EmailOtp::query()->where('user_id', $user->id)->update(['expires_at' => now()->subMinute()]);

    $this->withSession(['login.id' => $user->id])
        ->post(route('two-factor.login.store'), ['code' => '000000'])
        ->assertSessionHasErrors('code');
});

test('resending an otp invalidates the previous code and is rate limited', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();

    $this->post(route('login'), ['email' => $user->email, 'password' => 'password']);
    $firstCode = loginOtpCodeFor($user);

    $this->post(route('two-factor.login.resend'))->assertRedirect();
    $secondCode = null;
    Notification::assertSentTo($user, EmailOtpNotification::class, function (EmailOtpNotification $notification) use (&$secondCode): bool {
        $secondCode = $notification->code;

        return $notification->code !== null;
    });

    expect($secondCode)->not->toBe($firstCode);

    $this->withSession(['login.id' => $user->id])
        ->post(route('two-factor.login.store'), ['code' => $firstCode])
        ->assertSessionHasErrors('code');

    $this->post(route('two-factor.login.resend'));
    $this->post(route('two-factor.login.resend'));
    $this->post(route('two-factor.login.resend'));
    $this->post(route('two-factor.login.resend'))->assertTooManyRequests();
});

test('customer and staff routes remain protected before otp completion', function (string $routeName) {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create([
        'role' => str_contains($routeName, 'staff') ? UserRole::Admin : UserRole::Customer,
    ]);

    $this->post(route('login'), ['email' => $user->email, 'password' => 'password']);

    $this->get(route($routeName))->assertRedirect(route('login'));
})->with(['customer.booking.create', 'staff.index']);

test('otp purposes cannot be crossed', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();
    $otp = app(EmailOtpService::class)->issue($user, EmailOtpPurpose::DisableTwoFactor);
    $code = loginOtpCodeFor($user);

    expect(app(EmailOtpService::class)->verify($user, EmailOtpPurpose::Login, $code))->toBeFalse()
        ->and($otp->refresh()->used_at)->toBeNull();
});
