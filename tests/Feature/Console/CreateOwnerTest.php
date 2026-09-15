<?php

use App\Models\User;
use App\UserRole;
use Illuminate\Support\Facades\Hash;

test('local owner command creates a super admin with a hashed password', function () {
    $this->artisan('hotel:create-owner')
        ->expectsQuestion('Super Admin name', 'Test Owner')
        ->expectsQuestion('Super Admin email', 'owner-command@example.com')
        ->expectsQuestion('Super Admin password', 'owner-password-123')
        ->expectsOutput('Super Admin account created successfully.')
        ->assertSuccessful();

    $owner = User::where('email', 'owner-command@example.com')->firstOrFail();

    expect($owner->role)->toBe(UserRole::SuperAdmin)
        ->and(Hash::check('owner-password-123', $owner->password))->toBeTrue();
});

test('local owner command refuses an existing email', function () {
    User::factory()->create(['email' => 'existing@example.com']);

    $this->artisan('hotel:create-owner')
        ->expectsQuestion('Super Admin name', 'Another Owner')
        ->expectsQuestion('Super Admin email', 'existing@example.com')
        ->expectsQuestion('Super Admin password', 'owner-password-123')
        ->expectsOutputToContain('email has already been taken')
        ->assertFailed();

    expect(User::where('email', 'existing@example.com')->count())->toBe(1);
});
