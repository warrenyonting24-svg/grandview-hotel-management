<?php

use App\Models\User;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

test('unauthenticated users are redirected to login from staff routes', function () {
    $staff = User::factory()->create();

    $this->get(route('staff.index'))->assertRedirect(route('login'));
    $this->get(route('staff.create'))->assertRedirect(route('login'));
    $this->post(route('staff.store'), [])->assertRedirect(route('login'));
    $this->get(route('staff.edit', $staff))->assertRedirect(route('login'));
    $this->patch(route('staff.update', $staff), [])->assertRedirect(route('login'));
    $this->patch(route('staff.status', $staff))->assertRedirect(route('login'));
});

test('super admin can view staff list', function () {
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $this->actingAs($owner)
        ->get(route('staff.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data')
            ->has('filters'));
});

test('admin cannot access staff routes', function () {
    $manager = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($manager)
        ->get(route('staff.index'))
        ->assertForbidden();
});

test('non-management roles receive 403 on staff routes', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $target = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($user);

    $this->get(route('staff.index'))->assertForbidden();
    $this->get(route('staff.create'))->assertForbidden();
    $this->post(route('staff.store'), [
        'name' => 'New Staff',
        'email' => 'newstaff@example.com',
        'role' => UserRole::Customer->value,
        'password' => 'password123',
        'password_confirmation' => 'password123',
    ])->assertForbidden();
    $this->get(route('staff.edit', $target))->assertForbidden();
    $this->patch(route('staff.update', $target), [
        'name' => 'Updated Name',
        'email' => $target->email,
        'role' => UserRole::Customer->value,
    ])->assertForbidden();
    $this->patch(route('staff.status', $target))->assertForbidden();
})->with([
    UserRole::Customer,
    UserRole::Housekeeping,
    UserRole::Maintenance,
]);

test('staff list can be searched by name or email', function () {
    $owner = User::factory()->create(['name' => 'Root Owner', 'email' => 'root@hotel.com', 'role' => UserRole::SuperAdmin]);
    $alice = User::factory()->create(['name' => 'Alice Smith', 'email' => 'alice@hotel.com', 'role' => UserRole::Admin]);
    $bob = User::factory()->create(['name' => 'Bob Jones', 'email' => 'bob@hotel.com', 'role' => UserRole::Customer]);

    $this->actingAs($owner)
        ->get(route('staff.index', ['search' => 'Alice']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->where('staff.data.0.email', 'alice@hotel.com')
            ->has('staff.data', 1));

    $this->actingAs($owner)
        ->get(route('staff.index', ['search' => 'bob@hotel.com']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->where('staff.data.0.name', 'Bob Jones')
            ->has('staff.data', 1));
});

test('staff list can be filtered by role', function () {
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);
    User::factory()->create(['role' => UserRole::Admin]);
    User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($owner)
        ->get(route('staff.index', ['role' => 'admin']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 1)
            ->where('staff.data.0.role', 'admin'));
});

test('staff list can be filtered by active and inactive status', function () {
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);
    User::factory()->create(['role' => UserRole::Admin, 'is_active' => true]);
    $inactive = User::factory()->create(['role' => UserRole::Admin, 'is_active' => false]);

    $this->actingAs($owner)
        ->get(route('staff.index', ['status' => 'inactive']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 1)
            ->where('staff.data.0.id', $inactive->id));
});

test('super admin can view create staff form with all active roles', function () {
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $this->actingAs($owner)
        ->get(route('staff.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/create')
            ->has('allowedRoles', 4)
            ->where('allowedRoles.0.value', 'super_admin'));
});

test('admin cannot view create staff form', function () {
    $manager = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($manager)
        ->get(route('staff.create'))
        ->assertForbidden();
});

test('super admin can create staff with an active role', function () {
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $response = $this->actingAs($owner)
        ->post(route('staff.store'), [
            'name' => 'Second Owner',
            'email' => 'secondowner@hotel.com',
            'role' => UserRole::Admin->value,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'is_active' => true,
        ]);

    $response->assertRedirect(route('staff.index'));
    $this->assertDatabaseHas('users', [
        'email' => 'secondowner@hotel.com',
        'role' => UserRole::Admin->value,
        'is_active' => true,
    ]);
});

test('admin cannot create staff through the restricted staff route', function () {
    $manager = User::factory()->create(['role' => UserRole::Admin]);

    $response = $this->actingAs($manager)
        ->post(route('staff.store'), [
            'name' => 'Front Desk Staff',
            'email' => 'frontdesk@hotel.com',
            'role' => UserRole::Customer->value,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);

    $response->assertForbidden();
});

test('admin cannot create a super admin', function () {
    $manager = User::factory()->create(['role' => UserRole::Admin]);

    $response = $this->actingAs($manager)
        ->post(route('staff.store'), [
            'name' => 'Sneaky Owner',
            'email' => 'sneaky@hotel.com',
            'role' => UserRole::SuperAdmin->value,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);

    $response->assertForbidden();
    $this->assertDatabaseMissing('users', [
        'email' => 'sneaky@hotel.com',
    ]);
});

test('super admin can edit staff and update details', function () {
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $staff = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($owner)
        ->get(route('staff.edit', $staff))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/edit')
            ->where('staffUser.id', $staff->id));

    $response = $this->actingAs($owner)
        ->patch(route('staff.update', $staff), [
            'name' => 'Updated Admin',
            'email' => 'updated.receptionist@hotel.com',
            'role' => UserRole::Customer->value,
            'is_active' => true,
        ]);

    $response->assertRedirect(route('staff.index'));
    $this->assertDatabaseHas('users', [
        'id' => $staff->id,
        'name' => 'Updated Admin',
        'email' => 'updated.receptionist@hotel.com',
        'role' => UserRole::Customer->value,
    ]);
});

test('admin cannot view edit form or update a super admin', function () {
    $manager = User::factory()->create(['role' => UserRole::Admin]);
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $this->actingAs($manager)
        ->get(route('staff.edit', $owner))
        ->assertForbidden();

    $this->actingAs($manager)
        ->patch(route('staff.update', $owner), [
            'name' => 'Hacked Owner',
            'email' => $owner->email,
            'role' => UserRole::Admin->value,
        ])
        ->assertForbidden();
});

test('admin cannot promote staff to super admin', function () {
    $manager = User::factory()->create(['role' => UserRole::Admin]);
    $receptionist = User::factory()->create(['role' => UserRole::Customer]);

    $response = $this->actingAs($manager)
        ->patch(route('staff.update', $receptionist), [
            'name' => $receptionist->name,
            'email' => $receptionist->email,
            'role' => UserRole::SuperAdmin->value,
        ]);

    $response->assertForbidden();
    $this->assertDatabaseHas('users', [
        'id' => $receptionist->id,
        'role' => UserRole::Customer->value,
    ]);
});

test('super admin can toggle active status of staff', function () {
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $staff = User::factory()->create(['role' => UserRole::Admin, 'is_active' => true]);

    $this->actingAs($owner)
        ->patch(route('staff.status', $staff))
        ->assertRedirect();

    expect($staff->fresh()->is_active)->toBeFalse();

    $this->actingAs($owner)
        ->patch(route('staff.status', $staff))
        ->assertRedirect();

    expect($staff->fresh()->is_active)->toBeTrue();
});

test('admin cannot toggle status of a super admin', function () {
    $manager = User::factory()->create(['role' => UserRole::Admin]);
    $owner = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $this->actingAs($manager)
        ->patch(route('staff.status', $owner))
        ->assertForbidden();

    expect($owner->fresh()->is_active)->toBeTrue();
});

test('cannot deactivate the final active super admin via status toggle', function () {
    $soleOwner = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $response = $this->actingAs($soleOwner)
        ->patch(route('staff.status', $soleOwner));

    $response->assertSessionHasErrors('status');
    expect($soleOwner->fresh()->is_active)->toBeTrue();
});

test('cannot deactivate or demote the final active super admin via update', function () {
    $soleOwner = User::factory()->create(['role' => UserRole::SuperAdmin, 'is_active' => true]);

    $response = $this->actingAs($soleOwner)
        ->patch(route('staff.update', $soleOwner), [
            'name' => $soleOwner->name,
            'email' => $soleOwner->email,
            'role' => UserRole::SuperAdmin->value,
            'is_active' => false,
        ]);

    $response->assertSessionHasErrors('is_active');
    expect($soleOwner->fresh()->is_active)->toBeTrue();

    $responseDemote = $this->actingAs($soleOwner)
        ->patch(route('staff.update', $soleOwner), [
            'name' => $soleOwner->name,
            'email' => $soleOwner->email,
            'role' => UserRole::Admin->value,
            'is_active' => true,
        ]);

    $responseDemote->assertSessionHasErrors('role');
    expect($soleOwner->fresh()->role)->toBe(UserRole::SuperAdmin);
});

test('deactivated staff cannot log in', function () {
    $staff = User::factory()->create([
        'email' => 'inactive@hotel.com',
        'password' => bcrypt('password123'),
        'role' => UserRole::Admin,
        'is_active' => false,
    ]);

    $response = $this->post(route('login.store'), [
        'email' => 'inactive@hotel.com',
        'password' => 'password123',
    ]);

    $response->assertSessionHasErrors();
    $this->assertGuest();
});
