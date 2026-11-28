<?php

use App\Models\User;
use App\UserRole;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Route::middleware(['auth', 'role:administrator'])->get('/test-admin-only', fn () => response('ok'));
});

test('user roles are stored and cast to the enum', function () {
    $user = User::factory()->create(['role' => UserRole::Administrator]);

    expect($user->fresh()->role)
        ->toBe(UserRole::Administrator);

    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'role' => UserRole::Administrator->value,
    ]);
});

test('public registration always assigns the customer role and ignores a privileged role payload', function () {
    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => UserRole::Administrator->value,
    ]);

    $response->assertRedirect(route('dashboard', absolute: false));
    $this->assertAuthenticated();
    $this->assertDatabaseHas('users', [
        'email' => 'test@example.com',
        'role' => UserRole::Customer->value,
    ]);
});

test('administrator can access administrator-only functionality', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->get('/test-admin-only')->assertOk();
});

test('reservation staff and customer cannot access administrator-only functionality', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::ReservationStaff]));
    $this->get('/test-admin-only')->assertForbidden();

    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $this->get('/test-admin-only')->assertForbidden();
});

test('inactive authenticated users cannot access protected routes', function () {
    $user = User::factory()->create([
        'role' => UserRole::Administrator,
        'is_active' => false,
    ]);

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertForbidden();
});

test('authenticated user role is shared with Inertia', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('auth.user.role', UserRole::Administrator->value));
});
