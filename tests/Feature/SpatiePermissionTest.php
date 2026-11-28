<?php

use App\Models\User;
use App\UserRole;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function (): void {
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
});

test('a user can be assigned a Spatie administrator role', function (): void {
    Role::firstOrCreate(['name' => 'administrator', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::Administrator]);
    $user->assignRole('administrator');

    expect($user->hasRole('administrator'))->toBeTrue()
        ->and($user->getRoleNames())->toContain('administrator');
});

test('a reservation staff user has Spatie reservation_staff role after being synced', function (): void {
    Role::firstOrCreate(['name' => 'reservation_staff', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $user->assignRole('reservation_staff');

    expect($user->hasRole('reservation_staff'))->toBeTrue();
});

test('a customer user has Spatie customer role after being synced', function (): void {
    Role::firstOrCreate(['name' => 'customer', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::Customer]);
    $user->assignRole('customer');

    expect($user->hasRole('customer'))->toBeTrue();
});

test('a user with reservation_staff role inherits its permissions', function (): void {
    $staffRole = Role::firstOrCreate(['name' => 'reservation_staff', 'guard_name' => 'web']);
    $permission = Permission::firstOrCreate(['name' => 'reservations.confirm', 'guard_name' => 'web']);
    $staffRole->givePermissionTo($permission);

    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $user->assignRole('reservation_staff');

    expect($user->can('reservations.confirm'))->toBeTrue();
});

test('a customer cannot perform administrator-only operations', function (): void {
    Role::firstOrCreate(['name' => 'administrator', 'guard_name' => 'web']);
    $customerRole = Role::firstOrCreate(['name' => 'customer', 'guard_name' => 'web']);
    Permission::firstOrCreate(['name' => 'staff.manage', 'guard_name' => 'web']);
    Permission::firstOrCreate(['name' => 'bookings.create', 'guard_name' => 'web']);
    $customerRole->syncPermissions(['bookings.create']);

    $user = User::factory()->create(['role' => UserRole::Customer]);
    $user->assignRole('customer');

    expect($user->can('staff.manage'))->toBeFalse()
        ->and($user->can('bookings.create'))->toBeTrue();
});

test('unauthenticated users cannot access protected routes', function (): void {
    $this->get(route('dashboard'))->assertRedirect(route('login'));
});

test('inactive user with a Spatie role still cannot access protected routes', function (): void {
    Role::firstOrCreate(['name' => 'administrator', 'guard_name' => 'web']);

    $user = User::factory()->create([
        'role' => UserRole::Administrator,
        'is_active' => false,
    ]);
    $user->assignRole('administrator');

    $this->actingAs($user)->get(route('dashboard'))->assertForbidden();
});

test('UserRole helper methods work alongside Spatie roles', function (): void {
    Role::firstOrCreate(['name' => 'administrator', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::Administrator]);
    $user->assignRole('administrator');

    expect($user->isAdministrator())->toBeTrue()
        ->and($user->isReservationStaff())->toBeFalse()
        ->and($user->isCustomer())->toBeFalse()
        ->and($user->canAccessAdministrativeModules())->toBeTrue()
        ->and($user->hasRole('administrator'))->toBeTrue();
});
