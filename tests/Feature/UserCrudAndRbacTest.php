<?php

use App\Models\User;
use App\UserRole;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
});

test('authorized administrator can view user details show page', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    $targetUser = User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => true]);

    $this->actingAs($admin)->get(route('staff.show', $targetUser))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('staff/show')
            ->where('staffUser.id', $targetUser->id)
            ->where('staffUser.email', $targetUser->email)
            ->has('staffUser.roles')
            ->has('recentLogs')
        );
});

test('user create validates required fields, email format, and unique constraint', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    User::factory()->create(['email' => 'duplicate@hotel.test']);

    $this->actingAs($admin)->post(route('staff.store'), [
        'name' => '',
        'email' => 'duplicate@hotel.test',
        'role' => '',
        'password' => 'short',
        'password_confirmation' => 'mismatch',
    ])->assertSessionHasErrors(['name', 'email', 'role', 'password']);
});

test('user create hashes password and establishes Spatie role in database', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);

    $this->actingAs($admin)->post(route('staff.store'), [
        'name' => 'Alexander Hayes',
        'email' => 'alexander.hayes@hotel.test',
        'role' => UserRole::ReservationStaff->value,
        'password' => 'SecurePass123!',
        'password_confirmation' => 'SecurePass123!',
        'is_active' => true,
    ])->assertRedirect(route('staff.index'));

    $created = User::where('email', 'alexander.hayes@hotel.test')->first();
    expect($created)->not->toBeNull()
        ->and(Hash::check('SecurePass123!', $created->password))->toBeTrue()
        ->and($created->role)->toBe(UserRole::ReservationStaff)
        ->and($created->hasRole('reservation_staff'))->toBeTrue();

    $this->assertDatabaseHas('audit_logs', [
        'action' => 'staff.created',
        'auditable_id' => $created->id,
    ]);
});

test('user update safely handles optional password changes without overwriting', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    $target = User::factory()->create([
        'name' => 'Original Name',
        'email' => 'original@hotel.test',
        'password' => Hash::make('OriginalSecretPass!'),
        'role' => UserRole::ReservationStaff,
        'is_active' => true,
    ]);

    $oldHash = $target->password;

    $this->actingAs($admin)->patch(route('staff.update', $target), [
        'name' => 'Updated Name',
        'email' => 'original@hotel.test',
        'role' => UserRole::ReservationStaff->value,
        'is_active' => true,
    ])->assertRedirect(route('staff.index'));

    $target->refresh();

    expect($target->name)->toBe('Updated Name')
        ->and($target->password)->toBe($oldHash)
        ->and(Hash::check('OriginalSecretPass!', $target->password))->toBeTrue();
});

test('authorized administrator can delete a non-admin user and database cleans up relationships', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    $target = User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => true]);

    $this->actingAs($admin)->delete(route('staff.destroy', $target))
        ->assertRedirect(route('staff.index'));

    expect(User::find($target->id))->toBeNull();

    $this->assertDatabaseMissing('model_has_roles', [
        'model_id' => $target->id,
        'model_type' => User::class,
    ]);

    $this->assertDatabaseHas('audit_logs', [
        'action' => 'staff.deleted',
    ]);
});

test('user cannot delete their own account', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);

    $this->actingAs($admin)->delete(route('staff.destroy', $admin))
        ->assertStatus(422);

    expect(User::find($admin->id))->not->toBeNull();
});

test('administrator can view roles index and update role permissions', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);

    $this->actingAs($admin)->get(route('roles.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('roles/index')
            ->has('roles', 3)
            ->has('groupedPermissions')
            ->has('totalPermissionsCount')
        );

    $staffRole = Role::where('name', 'reservation_staff')->firstOrFail();

    $this->actingAs($admin)->put(route('roles.update', $staffRole), [
        'name' => 'reservation_staff',
        'permissions' => ['reservations.view', 'rooms.view'],
        'password' => 'password',
    ])->assertRedirect(route('roles.index'));

    $staffRole->refresh();
    expect($staffRole->hasPermissionTo('reservations.view'))->toBeTrue()
        ->and($staffRole->hasPermissionTo('rooms.view'))->toBeTrue();
});

test('administrator can assign direct permissions on a user', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    $staffUser = User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => true]);

    expect($staffUser->can('settings.update'))->toBeFalse();

    $this->actingAs($admin)->patch(route('staff.update', $staffUser), [
        'name' => $staffUser->name,
        'email' => $staffUser->email,
        'role' => UserRole::ReservationStaff->value,
        'is_active' => true,
        'permissions' => ['settings.update'],
    ])->assertRedirect(route('staff.index'));

    $staffUser->refresh();

    expect($staffUser->hasDirectPermission('settings.update'))->toBeTrue()
        ->and($staffUser->can('settings.update'))->toBeTrue();
});

test('restricted user attempting DELETE on user is blocked by server-side authorization', function () {
    $restrictedUser = User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => true]);
    $targetUser = User::factory()->create(['name' => 'Target User', 'role' => UserRole::Customer, 'is_active' => true]);

    expect($restrictedUser->can('staff.delete'))->toBeFalse();

    $this->actingAs($restrictedUser)->delete(route('staff.destroy', $targetUser))->assertForbidden();

    $this->assertDatabaseHas('users', [
        'id' => $targetUser->id,
        'name' => 'Target User',
    ]);
});

test('restricted user cannot access or modify roles', function () {
    $restrictedUser = User::factory()->create(['role' => UserRole::Customer, 'is_active' => true]);
    $staffRole = Role::where('name', 'reservation_staff')->firstOrFail();

    $this->actingAs($restrictedUser)->get(route('roles.index'))->assertForbidden();
    $this->actingAs($restrictedUser)->put(route('roles.update', $staffRole), [
        'permissions' => ['rooms.view'],
    ])->assertForbidden();
});
