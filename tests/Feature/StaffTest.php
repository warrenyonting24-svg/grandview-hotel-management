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

test('administrator can view staff list', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);

    $this->actingAs($admin)
        ->get(route('staff.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data')
            ->has('filters'));
});

test('non-administrators receive 403 on staff routes', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $target = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($user);

    $this->get(route('staff.index'))->assertForbidden();
    $this->get(route('staff.create'))->assertForbidden();
    $this->post(route('staff.store'), [
        'name' => 'New Staff',
        'email' => 'newstaff@example.com',
        'role' => UserRole::ReservationStaff->value,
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
    UserRole::ReservationStaff,
]);

test('staff list can be searched by name or email', function () {
    $admin = User::factory()->create(['name' => 'Grandview Admin', 'email' => 'admin@hotel.com', 'role' => UserRole::Administrator]);
    User::factory()->create(['name' => 'Alice Smith', 'email' => 'alice@hotel.com', 'role' => UserRole::ReservationStaff]);
    User::factory()->create(['name' => 'Bob Jones', 'email' => 'bob@hotel.com', 'role' => UserRole::Customer]);

    $this->actingAs($admin)
        ->get(route('staff.index', ['search' => 'Alice']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->where('staff.data.0.email', 'alice@hotel.com')
            ->has('staff.data', 1));

    $this->actingAs($admin)
        ->get(route('staff.index', ['search' => 'bob@hotel.com']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->where('staff.data.0.name', 'Bob Jones')
            ->has('staff.data', 1));
});

test('staff list can be filtered by role and status', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => true]);
    $inactive = User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => false]);

    $this->actingAs($admin)
        ->get(route('staff.index', ['role' => UserRole::ReservationStaff->value]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 2));

    $this->actingAs($admin)
        ->get(route('staff.index', ['status' => 'inactive']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 1)
            ->where('staff.data.0.id', $inactive->id));
});

test('administrator can view create staff form with all active roles', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);

    $this->actingAs($admin)
        ->get(route('staff.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/create')
            ->has('allowedRoles', count(UserRole::activeCases())));
});

test('administrator can create and edit staff accounts', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);

    $response = $this->actingAs($admin)
        ->post(route('staff.store'), [
            'name' => 'Reservation Agent',
            'email' => 'agent@hotel.com',
            'role' => UserRole::ReservationStaff->value,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'is_active' => true,
        ]);

    $response->assertRedirect(route('staff.index'));
    $staff = User::where('email', 'agent@hotel.com')->firstOrFail();

    expect($staff->role)->toBe(UserRole::ReservationStaff)
        ->and($staff->is_active)->toBeTrue();

    $this->actingAs($admin)
        ->patch(route('staff.update', $staff), [
            'name' => 'Updated Agent',
            'email' => 'updated.agent@hotel.com',
            'role' => UserRole::Customer->value,
            'is_active' => true,
        ])
        ->assertRedirect(route('staff.index'));

    expect($staff->fresh()->name)->toBe('Updated Agent')
        ->and($staff->fresh()->role)->toBe(UserRole::Customer);
});

test('administrator can toggle active status of staff but cannot deactivate sole active administrator', function () {
    $soleAdmin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    $staff = User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => true]);

    $this->actingAs($soleAdmin)
        ->patch(route('staff.status', $staff))
        ->assertRedirect();
    expect($staff->fresh()->is_active)->toBeFalse();

    $this->actingAs($soleAdmin)
        ->patch(route('staff.status', $staff))
        ->assertRedirect();
    expect($staff->fresh()->is_active)->toBeTrue();

    $this->actingAs($soleAdmin)
        ->patch(route('staff.status', $soleAdmin))
        ->assertSessionHasErrors('status');
    expect($soleAdmin->fresh()->is_active)->toBeTrue();
});

test('deactivated staff cannot log in', function () {
    User::factory()->create([
        'email' => 'inactive@hotel.com',
        'password' => bcrypt('password123'),
        'role' => UserRole::ReservationStaff,
        'is_active' => false,
    ]);

    $response = $this->post(route('login.store'), [
        'email' => 'inactive@hotel.com',
        'password' => 'password123',
    ]);

    $response->assertSessionHasErrors();
    $this->assertGuest();
});
