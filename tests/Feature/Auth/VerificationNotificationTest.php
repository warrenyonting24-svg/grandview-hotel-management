<?php

use App\Mail\EmailVerificationOtpMail;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::emailVerification());
});

test('sends verification notification', function () {
    Mail::fake();

    $user = User::factory()->unverified()->create();

    $this->actingAs($user)
        ->post(route('verification.send'))
        ->assertSessionHas('status');

    Mail::assertSent(EmailVerificationOtpMail::class, function ($mail) use ($user) {
        return $mail->hasTo($user->email) && strlen($mail->otp) === 6;
    });
});

test('does not send verification notification if email is verified', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('verification.send'))
        ->assertRedirect(route('dashboard', absolute: false));

    Notification::assertNothingSent();
});

test('unauthenticated user cannot trigger verification notification', function () {
    Notification::fake();

    $this->post(route('verification.send'))
        ->assertRedirect(route('login'));

    Notification::assertNothingSent();
});
