<?php

use App\Models\User;
use App\UserRole;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

test('security page is displayed', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->get(route('security.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/security')
            ->has('passwordRules'),
        );
});

test('security page requires password confirmation', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    $response = $this->actingAs($user)
        ->get(route('security.edit'));

    $response->assertRedirect(route('password.confirm'));
});

test('password can be updated', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    $response = $this
        ->actingAs($user)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('security.edit'));

    $this->assertAuthenticatedAs($user);
    expect(Hash::check('new-password', $user->refresh()->password))->toBeTrue();
});

test('password confirmation is required to update password', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    $this->actingAs($user)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'new-password',
        ])
        ->assertSessionHasErrors('password');
});

test('new password must pass the password rules', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    $this->actingAs($user)
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => '',
            'password_confirmation' => '',
        ])
        ->assertSessionHasErrors('password');
});

test('customer can update their own password', function () {
    $user = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($user)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'customer-new-password',
            'password_confirmation' => 'customer-new-password',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('security.edit'));

    expect(Hash::check('customer-new-password', $user->refresh()->password))->toBeTrue();
});

test('correct password must be provided to update password', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    $response = $this
        ->actingAs($user)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'wrong-password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ]);

    $response
        ->assertSessionHasErrors('current_password')
        ->assertRedirect(route('security.edit'));
});

test('users cannot update another account password', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($admin)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'customer-new-password',
            'password_confirmation' => 'customer-new-password',
            'user_id' => $customer->id,
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('security.edit'));

    expect(Hash::check('customer-new-password', $admin->refresh()->password))->toBeTrue()
        ->and(Hash::check('password', $customer->refresh()->password))->toBeTrue();
});

test('admin users with profile access can update their password', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    $this->actingAs($user)
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'NewSecurePass1!',
            'password_confirmation' => 'NewSecurePass1!',
        ])
        ->assertRedirect();
});
