<?php

use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::registration());
});

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('new users can register', function () {
    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('registration triggers email verification notification with valid signed URL', function () {
    Notification::fake();

    $response = $this->post(route('register.store'), [
        'name' => 'New Customer',
        'email' => 'customer.test@example.com',
        'password' => 'SecurePass123!',
        'password_confirmation' => 'SecurePass123!',
    ]);

    $response->assertRedirect(route('dashboard', absolute: false));

    $user = User::where('email', 'customer.test@example.com')->firstOrFail();

    Notification::assertSentTo(
        $user,
        VerifyEmail::class,
        function ($notification) use ($user) {
            $mail = $notification->toMail($user);
            expect($mail->actionUrl)->toContain('email/verify/'.$user->id.'/'.sha1($user->getEmailForVerification()));
            expect($mail->actionUrl)->toContain('signature=');

            return true;
        }
    );
});
