<?php

use App\Models\User;
use App\UserRole;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function (): void {
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
});

// ---------------------------------------------------------------------------
// Role assignment
// ---------------------------------------------------------------------------

test('a user can be assigned a Spatie role', function (): void {
    Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::Admin]);
    $user->assignRole('admin');

    expect($user->hasRole('admin'))->toBeTrue()
        ->and($user->getRoleNames())->toContain('admin');
});

test('a super_admin user has Spatie super_admin role after being synced', function (): void {
    Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $user->assignRole('super_admin');

    expect($user->hasRole('super_admin'))->toBeTrue();
});

test('a customer user has Spatie customer role after being synced', function (): void {
    Role::firstOrCreate(['name' => 'customer', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::Customer]);
    $user->assignRole('customer');

    expect($user->hasRole('customer'))->toBeTrue();
});

// ---------------------------------------------------------------------------
// Permission checks
// ---------------------------------------------------------------------------

test('a user with the admin role inherits its permissions', function (): void {
    $adminRole = Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
    $permission = Permission::firstOrCreate(['name' => 'manage reservations', 'guard_name' => 'web']);
    $adminRole->givePermissionTo($permission);

    $user = User::factory()->create(['role' => UserRole::Admin]);
    $user->assignRole('admin');

    expect($user->can('manage reservations'))->toBeTrue();
});

test('a customer cannot perform admin-only operations', function (): void {
    Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
    $customerRole = Role::firstOrCreate(['name' => 'customer', 'guard_name' => 'web']);
    $permission = Permission::firstOrCreate(['name' => 'manage staff', 'guard_name' => 'web']);
    Permission::firstOrCreate(['name' => 'view dashboard', 'guard_name' => 'web']);
    $customerRole->syncPermissions(['view dashboard']);

    $user = User::factory()->create(['role' => UserRole::Customer]);
    $user->assignRole('customer');

    expect($user->can('manage staff'))->toBeFalse()
        ->and($user->can('view dashboard'))->toBeTrue();
});

test('super_admin role has all permissions', function (): void {
    $permissions = ['view dashboard', 'manage rooms', 'manage staff'];
    foreach ($permissions as $perm) {
        Permission::firstOrCreate(['name' => $perm, 'guard_name' => 'web']);
    }

    $superAdminRole = Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'web']);
    $superAdminRole->syncPermissions($permissions);

    $user = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $user->assignRole('super_admin');

    foreach ($permissions as $perm) {
        expect($user->can($perm))->toBeTrue("Expected super_admin to have permission: {$perm}");
    }
});

// ---------------------------------------------------------------------------
// Route / HTTP authorization
// ---------------------------------------------------------------------------

test('unauthenticated users cannot access protected routes', function (): void {
    $this->get(route('dashboard'))->assertRedirect(route('login'));
});

test('inactive user with a Spatie role still cannot access protected routes', function (): void {
    Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);

    $user = User::factory()->create([
        'role' => UserRole::Admin,
        'is_active' => false,
    ]);
    $user->assignRole('admin');

    $this->actingAs($user)->get(route('dashboard'))->assertForbidden();
});

test('legacy UserRole column methods still work alongside Spatie', function (): void {
    Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'web']);

    $user = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $user->assignRole('super_admin');

    // Legacy helpers intact
    expect($user->isSuperAdmin())->toBeTrue()
        ->and($user->isAdmin())->toBeFalse()
        ->and($user->isCustomer())->toBeFalse()
        ->and($user->canAccessAdministrativeModules())->toBeTrue();

    // Spatie check also works
    expect($user->hasRole('super_admin'))->toBeTrue();
});
