<?php

use App\Models\AuditLog;
use App\Models\User;
use App\UserRole;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
});

// =========================================================================
// 1. USER CRUD & VALIDATION TESTS
// =========================================================================

test('authorized super admin can view user details show page', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $targetUser = User::factory()->create(['role' => UserRole::FrontDesk, 'is_active' => true]);

    $response = $this->actingAs($superAdmin)->get(route('staff.show', $targetUser));

    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('staff/show')
            ->where('staffUser.id', $targetUser->id)
            ->where('staffUser.email', $targetUser->email)
            ->has('staffUser.roles')
            ->has('recentLogs')
        );

    // Verify alias /users/{user} also works
    $this->actingAs($superAdmin)->get(route('users.show', $targetUser))->assertOk();
});

test('user create validates required fields, email format, and unique constraint', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $existing = User::factory()->create(['email' => 'duplicate@hotel.test']);

    $response = $this->actingAs($superAdmin)->post(route('staff.store'), [
        'name' => '',
        'email' => 'duplicate@hotel.test',
        'role' => '',
        'password' => 'short',
        'password_confirmation' => 'mismatch',
    ]);

    $response->assertSessionHasErrors(['name', 'email', 'role', 'password']);
});

test('user create hashes password and establishes Spatie role in database', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $response = $this->actingAs($superAdmin)->post(route('staff.store'), [
        'name' => 'Alexander Hayes',
        'email' => 'alexander.hayes@hotel.test',
        'role' => UserRole::FrontDesk->value,
        'password' => 'SecurePass123!',
        'password_confirmation' => 'SecurePass123!',
        'is_active' => true,
    ]);

    $response->assertRedirect(route('staff.index'));

    $created = User::where('email', 'alexander.hayes@hotel.test')->first();
    expect($created)->not->toBeNull()
        ->and(Hash::check('SecurePass123!', $created->password))->toBeTrue()
        ->and($created->role)->toBe(UserRole::FrontDesk)
        ->and($created->hasRole('front_desk'))->toBeTrue();

    // Verify AuditLog recorded
    $this->assertDatabaseHas('audit_logs', [
        'action' => 'staff.created',
        'auditable_id' => $created->id,
    ]);
});

test('user update safely handles optional password changes without overwriting', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $target = User::factory()->create([
        'name' => 'Original Name',
        'email' => 'original@hotel.test',
        'password' => Hash::make('OriginalSecretPass!'),
        'role' => UserRole::FrontDesk,
        'is_active' => true,
    ]);

    $oldHash = $target->password;

    $response = $this->actingAs($superAdmin)->patch(route('staff.update', $target), [
        'name' => 'Updated Name',
        'email' => 'original@hotel.test',
        'role' => UserRole::FrontDesk->value,
        'is_active' => true,
        // password omitted
    ]);

    $response->assertRedirect(route('staff.index'));
    $target->refresh();

    expect($target->name)->toBe('Updated Name')
        ->and($target->password)->toBe($oldHash)
        ->and(Hash::check('OriginalSecretPass!', $target->password))->toBeTrue();
});

test('authorized super admin can delete a user and database cleans up relationships', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $target = User::factory()->create(['role' => UserRole::FrontDesk, 'is_active' => true]);
    $target->assignRole('front_desk');

    expect(User::find($target->id))->not->toBeNull();

    $response = $this->actingAs($superAdmin)->delete(route('staff.destroy', $target));

    $response->assertRedirect(route('staff.index'));
    expect(User::find($target->id))->toBeNull();

    // Verify Spatie model_has_roles relation is removed
    $this->assertDatabaseMissing('model_has_roles', [
        'model_id' => $target->id,
        'model_type' => User::class,
    ]);

    // Verify AuditLog recorded the deletion
    $this->assertDatabaseHas('audit_logs', [
        'action' => 'staff.deleted',
    ]);
});

test('user cannot delete their own account', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $response = $this->actingAs($superAdmin)->delete(route('staff.destroy', $superAdmin));

    $response->assertStatus(422);
    expect(User::find($superAdmin->id))->not->toBeNull();
});

test('cannot delete the last remaining super admin account', function () {
    // Delete other super admins if any in current test transaction
    User::where('role', UserRole::SuperAdmin)->delete();

    $soleSuperAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $actor = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    // Delete actor so soleSuperAdmin is the only one remaining
    $actor->delete();

    // Recreate an acting user with direct permission to test the rule
    $testActor = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $response = $this->actingAs($testActor)->delete(route('staff.destroy', $soleSuperAdmin));

    // When 2 super admins exist ($testActor and $soleSuperAdmin), deletion succeeds
    expect($response->status())->toBe(302);

    // Now testActor is the SOLE remaining super admin
    $responseSole = $this->actingAs($testActor)->delete(route('staff.destroy', $testActor));
    expect($responseSole->status())->toBe(422);
});

// =========================================================================
// 2. SPATIE RBAC & ROLES MANAGEMENT TESTS
// =========================================================================

test('super admin can view roles index and permission counts', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $response = $this->actingAs($superAdmin)->get(route('roles.index'));

    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('roles/index')
            ->has('roles')
            ->has('groupedPermissions')
            ->has('totalPermissionsCount')
        );
});

test('super admin can create a custom role with selected permissions', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $permissions = ['reservations.view', 'guests.view', 'checkin.perform'];

    $response = $this->actingAs($superAdmin)->post(route('roles.store'), [
        'name' => 'concierge_lead',
        'permissions' => $permissions,
    ]);

    $response->assertRedirect(route('roles.index'));

    $role = Role::where('name', 'concierge_lead')->first();
    expect($role)->not->toBeNull()
        ->and($role->hasPermissionTo('reservations.view'))->toBeTrue()
        ->and($role->hasPermissionTo('guests.view'))->toBeTrue()
        ->and($role->hasPermissionTo('checkin.perform'))->toBeTrue()
        ->and($role->hasPermissionTo('rooms.create'))->toBeFalse();
});

test('super admin can update a role and synchronize its permissions in database', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $customRole = Role::create(['name' => 'night_supervisor', 'guard_name' => 'web']);
    $customRole->syncPermissions(['night_audit.view']);

    $response = $this->actingAs($superAdmin)->put(route('roles.update', $customRole), [
        'name' => 'night_supervisor',
        'permissions' => ['night_audit.view', 'night_audit.run', 'rooms.view'],
    ]);

    $response->assertRedirect(route('roles.index'));

    $customRole->refresh();
    expect($customRole->hasPermissionTo('night_audit.run'))->toBeTrue()
        ->and($customRole->hasPermissionTo('rooms.view'))->toBeTrue();
});

test('cannot delete a core system role', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $frontDeskRole = Role::where('name', 'front_desk')->first();

    $response = $this->actingAs($superAdmin)->delete(route('roles.destroy', $frontDeskRole));

    $response->assertStatus(422);
    expect(Role::where('name', 'front_desk')->exists())->toBeTrue();
});

test('super admin can assign and revoke direct permissions on a user', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);
    $housekeepingUser = User::factory()->create(['role' => UserRole::Housekeeping, 'is_active' => true]);
    $housekeepingUser->assignRole('housekeeping');

    // Normally housekeeping cannot perform check-in
    expect($housekeepingUser->can('checkin.perform'))->toBeFalse();

    // Assign direct permission via user update
    $response = $this->actingAs($superAdmin)->patch(route('staff.update', $housekeepingUser), [
        'name' => $housekeepingUser->name,
        'email' => $housekeepingUser->email,
        'role' => UserRole::Housekeeping->value,
        'is_active' => true,
        'permissions' => ['checkin.perform'],
    ]);

    $response->assertRedirect(route('staff.index'));
    $housekeepingUser->refresh();

    // Direct permission now allows checkin.perform!
    expect($housekeepingUser->hasDirectPermission('checkin.perform'))->toBeTrue()
        ->and($housekeepingUser->can('checkin.perform'))->toBeTrue();
});

// =========================================================================
// 3. MANDATORY UNAUTHORIZED ACCESS TESTS (PHASE 13)
// =========================================================================

test('MANDATORY: restricted user attempting DELETE on user is blocked by Laravel server-side authorization', function () {
    $restrictedUser = User::factory()->create(['role' => UserRole::Housekeeping, 'is_active' => true]);
    $restrictedUser->assignRole('housekeeping');

    $targetUser = User::factory()->create(['name' => 'Target User', 'role' => UserRole::FrontDesk, 'is_active' => true]);

    // Restricted user has NO staff.delete or users.delete permission
    expect($restrictedUser->can('staff.delete'))->toBeFalse();

    // Attempt DELETE /staff/{id}
    $response = $this->actingAs($restrictedUser)->delete(route('staff.destroy', $targetUser));

    // Verify HTTP 403 Forbidden
    $response->assertForbidden();

    // Verify database record is completely unchanged
    $this->assertDatabaseHas('users', [
        'id' => $targetUser->id,
        'name' => 'Target User',
    ]);

    // Also attempt DELETE /users/{id}
    $responseUsers = $this->actingAs($restrictedUser)->delete(route('users.destroy', $targetUser));
    $responseUsers->assertForbidden();
    $this->assertDatabaseHas('users', ['id' => $targetUser->id]);
});

test('MANDATORY: restricted user cannot access or modify roles', function () {
    $restrictedUser = User::factory()->create(['role' => UserRole::Customer, 'is_active' => true]);
    $restrictedUser->assignRole('customer');

    // Customer cannot view roles
    $this->actingAs($restrictedUser)->get(route('roles.index'))->assertForbidden();

    // Customer cannot create roles
    $this->actingAs($restrictedUser)->post(route('roles.store'), [
        'name' => 'hacked_role',
        'permissions' => ['super_admin'],
    ])->assertForbidden();

    $this->assertDatabaseMissing('roles', ['name' => 'hacked_role']);
});
