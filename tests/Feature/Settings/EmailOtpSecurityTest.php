<?php

use App\EmailOtpPurpose;
use App\Models\User;
use App\Notifications\EmailOtpNotification;
use App\UserRole;
use Illuminate\Support\Facades\Notification;

function securityOtpCodeFor(User $user): string
{
    $code = null;

    Notification::assertSentTo($user, EmailOtpNotification::class, function (EmailOtpNotification $notification) use (&$code): bool {
        $code = $notification->code;

        return true;
    });

    return $code;
}

test('a user can enable two-step verification with an email otp', function () {
    Notification::fake();
    $user = User::factory()->create(['role' => UserRole::Customer]);

    $response = $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.enable'))
        ->assertRedirect();

    expect($user->refresh()->two_factor_enabled)->toBeFalse();
    $response->assertSessionHas('security.otp.action', EmailOtpPurpose::EnableTwoFactor->value);
    $code = securityOtpCodeFor($user);

    $this->post(route('two-factor.verify'), ['code' => $code])->assertRedirect();

    expect($user->refresh()->two_factor_enabled)->toBeTrue();
});

test('an incorrect otp does not enable two-step verification', function () {
    Notification::fake();
    $user = User::factory()->create();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.enable'));

    $this->post(route('two-factor.verify'), ['code' => '000000'])->assertSessionHasErrors('code');
    expect($user->refresh()->two_factor_enabled)->toBeFalse();
});

test('a user can disable two-step verification only after email otp verification', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.disable'));

    $code = securityOtpCodeFor($user);
    $this->post(route('two-factor.verify'), ['code' => $code])->assertRedirect();

    expect($user->refresh()->two_factor_enabled)->toBeFalse();
});

test('security otp actions require password confirmation', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('two-factor.enable'))
        ->assertRedirect(route('password.confirm'));
});

test('a customer cannot modify another users two-step verification', function () {
    Notification::fake();
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $target = User::factory()->withTwoFactor()->create();

    $this->actingAs($customer)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.disable'), ['user_id' => $target->id]);

    expect($target->refresh()->two_factor_enabled)->toBeTrue();
    Notification::assertNotSentTo($target, EmailOtpNotification::class);
});

test('security otp resend is limited per authenticated account', function () {
    Notification::fake();
    $user = User::factory()->create();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.enable'));

    $this->post(route('two-factor.resend'));
    $this->post(route('two-factor.resend'));
    $this->post(route('two-factor.resend'));
    $this->post(route('two-factor.resend'))->assertTooManyRequests();
});
