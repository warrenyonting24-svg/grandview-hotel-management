<?php

use App\Jobs\SendEmailVerificationNotificationJob;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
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

test('registration dispatches email verification notification job to queue', function () {
    Queue::fake();

    $this->post(route('register.store'), [
        'name' => 'Queued Customer',
        'email' => 'queued.customer@example.com',
        'password' => 'SecurePass123!',
        'password_confirmation' => 'SecurePass123!',
    ]);

    $user = User::where('email', 'queued.customer@example.com')->firstOrFail();

    Queue::assertPushed(SendEmailVerificationNotificationJob::class, function ($job) use ($user) {
        return $job->user->id === $user->id;
    });
});

test('email verification job handles delivery failure gracefully without throwing uncaught exceptions', function () {
    $user = User::factory()->unverified()->create();

    Notification::shouldReceive('send')
        ->andThrow(new Exception('SMTP connection timeout'));

    Exceptions::fake();

    $job = new SendEmailVerificationNotificationJob($user);
    $job->handle();

    Exceptions::assertReported(function (Exception $e) {
        return $e->getMessage() === 'SMTP connection timeout';
    });
});
