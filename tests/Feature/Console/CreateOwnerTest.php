<?php

use App\Models\User;
use App\UserRole;
use Illuminate\Support\Facades\Hash;

test('local owner command creates an administrator with a hashed password', function () {
    $this->artisan('hotel:create-owner')
        ->expectsQuestion('Administrator name', 'Test Owner')
        ->expectsQuestion('Administrator email', 'owner-command@example.com')
        ->expectsQuestion('Administrator password', 'owner-password-123')
        ->expectsOutput('Administrator account created successfully.')
        ->assertSuccessful();

    $owner = User::where('email', 'owner-command@example.com')->firstOrFail();

    expect($owner->role)->toBe(UserRole::Administrator)
        ->and(Hash::check('owner-password-123', $owner->password))->toBeTrue();
});

test('local owner command refuses an existing email', function () {
    User::factory()->create(['email' => 'existing@example.com']);

    $this->artisan('hotel:create-owner')
        ->expectsQuestion('Administrator name', 'Another Owner')
        ->expectsQuestion('Administrator email', 'existing@example.com')
        ->expectsQuestion('Administrator password', 'owner-password-123')
        ->expectsOutputToContain('email has already been taken')
        ->assertFailed();

    expect(User::where('email', 'existing@example.com')->count())->toBe(1);
});
