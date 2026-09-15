<?php

use App\Models\User;
use App\UserRole;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Route::middleware(['auth', 'role:super_admin'])->get('/test-super-admin-only', fn () => response('ok'));
});

test('user roles are stored and cast to the enum', function () {
    $user = User::factory()->create(['role' => UserRole::Admin]);

    expect($user->fresh()->role)
        ->toBe(UserRole::Admin);

    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'role' => UserRole::Admin->value,
    ]);
});

test('public registration always assigns the customer role and ignores a privileged role payload', function () {
    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => UserRole::SuperAdmin->value,
    ]);

    $response->assertRedirect(route('dashboard', absolute: false));
    $this->assertAuthenticated();
    $this->assertDatabaseHas('users', [
        'email' => 'test@example.com',
        'role' => UserRole::Customer->value,
    ]);
});

test('super admin can access super-admin-only functionality', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get('/test-super-admin-only')->assertOk();
});

test('admin and customer cannot access super-admin-only functionality', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $this->get('/test-super-admin-only')->assertForbidden();

    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $this->get('/test-super-admin-only')->assertForbidden();
});

test('inactive authenticated users cannot access protected routes', function () {
    $user = User::factory()->create([
        'role' => UserRole::Admin,
        'is_active' => false,
    ]);

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertForbidden();
});

test('authenticated user role is shared with Inertia', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('auth.user.role', UserRole::Admin->value));
});

test('legacy admin-only roles without access receive 403 on protected routes', function (UserRole $role) {
    $this->actingAs(User::factory()->create(['role' => $role]));

    $this->get(route('dashboard'))->assertForbidden();
    $this->get(route('guests.index'))->assertForbidden();
    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('checkinout.index'))->assertForbidden();
    $this->get(route('payments.index'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('staff.index'))->assertForbidden();
})->with([
    UserRole::Owner,
    UserRole::Manager,
    UserRole::Receptionist,
    UserRole::Accountant,
    UserRole::Housekeeping,
    UserRole::Maintenance,
]);
