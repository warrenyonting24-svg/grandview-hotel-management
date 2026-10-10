<?php

use App\GuestIdType;
use App\Models\Guest;
use App\Models\User;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

test('guests requires authentication', function () {
    $this->get(route('guests.index'))
        ->assertRedirect(route('login'));
});

test('super admin can view guests', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('guests.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/index')
            ->where('canManage', true)
            ->where('canToggleStatus', true));
});

test('admin can view guests', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('guests.index'))->assertOk();
});

test('customer cannot access guest management', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $guest = Guest::factory()->create();

    $this->get(route('guests.index'))->assertForbidden();
    $this->get(route('guests.create'))->assertForbidden();
    $this->post(route('guests.store'), guestPayload())->assertForbidden();
    $this->get(route('guests.edit', $guest))->assertForbidden();
    $this->patch(route('guests.update', $guest), guestPayload())->assertForbidden();
    $this->patch(route('guests.status', $guest), ['is_active' => false])->assertForbidden();
});

test('housekeeping cannot access guests', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));

    $this->get(route('guests.index'))->assertForbidden();
});

test('maintenance cannot access guests', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));

    $this->get(route('guests.index'))->assertForbidden();
});

test('super admin can create a guest', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->post(route('guests.store'), guestPayload())
        ->assertRedirect(route('guests.index', absolute: false));

    $this->assertDatabaseHas('guests', [
        'first_name' => 'Ada',
        'last_name' => 'Lovelace',
        'email' => 'ada@example.com',
        'is_active' => true,
    ]);
});

test('admin can create a guest', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->post(route('guests.store'), guestPayload())->assertRedirect();

    expect(Guest::where('email', 'ada@example.com')->exists())->toBeTrue();
});

test('guest validation rejects missing names and future dates of birth', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->post(route('guests.store'), [
        ...guestPayload(),
        'first_name' => '',
        'last_name' => '',
        'email' => 'not-an-email',
        'date_of_birth' => now()->addDay()->toDateString(),
    ])->assertSessionHasErrors(['first_name', 'last_name', 'email', 'date_of_birth']);
});

test('email is optional when creating a guest', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->post(route('guests.store'), [
        ...guestPayload(),
        'email' => null,
    ])->assertRedirect();

    $this->assertDatabaseHas('guests', [
        'first_name' => 'Ada',
        'last_name' => 'Lovelace',
        'email' => null,
    ]);
});

test('duplicate guest emails are allowed when confirmed', function () {
    Guest::factory()->create(['email' => 'shared@example.com']);
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    // Without confirmation, potential duplicate is detected and redirected back
    $this->from(route('guests.create'))
        ->post(route('guests.store'), [
            ...guestPayload(),
            'email' => 'shared@example.com',
        ])
        ->assertRedirect(route('guests.create'))
        ->assertSessionHas('potential_duplicates');

    // With confirmation, deliberate creation proceeds
    $this->post(route('guests.store'), [
        ...guestPayload(),
        'email' => 'shared@example.com',
        'confirm_duplicate' => true,
    ])->assertRedirect(route('guests.index', absolute: false));

    expect(Guest::where('email', 'shared@example.com')->count())->toBe(2);
});

test('admin can edit a guest', function () {
    $guest = Guest::factory()->create();
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->patch(route('guests.update', $guest), [
        ...guestPayload(),
        'first_name' => 'Grace',
        'last_name' => 'Hopper',
        'phone' => '555-0100',
        'city' => 'Manila',
        'is_active' => true,
    ])->assertRedirect();

    expect($guest->fresh()->first_name)->toBe('Grace')
        ->and($guest->fresh()->last_name)->toBe('Hopper')
        ->and($guest->fresh()->phone)->toBe('555-0100')
        ->and($guest->fresh()->city)->toBe('Manila');
});

test('super admin can deactivate and reactivate a guest', function () {
    $guest = Guest::factory()->create(['is_active' => true]);
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->patch(route('guests.status', $guest), ['is_active' => false])->assertRedirect();
    expect($guest->fresh()->is_active)->toBeFalse();
    $this->assertDatabaseHas('guests', ['id' => $guest->id]);

    $this->patch(route('guests.status', $guest), ['is_active' => true])->assertRedirect();
    expect($guest->fresh()->is_active)->toBeTrue();
});

test('super admin can deactivate a guest', function () {
    $guest = Guest::factory()->create();
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->patch(route('guests.status', $guest), ['is_active' => false])->assertRedirect();
    expect($guest->fresh()->is_active)->toBeFalse();
});

test('guest search matches first name last name email and phone', function () {
    Guest::factory()->create([
        'first_name' => 'Nikola',
        'last_name' => 'Tesla',
        'email' => 'nikola@example.com',
        'phone' => '111-222-3333',
    ]);
    Guest::factory()->create([
        'first_name' => 'Marie',
        'last_name' => 'Curie',
        'email' => 'marie@example.com',
        'phone' => '444-555-6666',
    ]);
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('guests.index', ['search' => 'Nikola']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('guests.data', 1)
            ->where('guests.data.0.last_name', 'Tesla'));

    $this->get(route('guests.index', ['search' => 'Curie']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('guests.data', 1)
            ->where('guests.data.0.first_name', 'Marie'));

    $this->get(route('guests.index', ['search' => 'nikola@example.com']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('guests.data', 1)
            ->where('guests.data.0.first_name', 'Nikola'));

    $this->get(route('guests.index', ['search' => '444-555']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('guests.data', 1)
            ->where('guests.data.0.last_name', 'Curie'));
});

test('guest pagination returns later pages', function () {
    Guest::factory()->count(16)->create();
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('guests.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('guests.data', 15)
            ->where('guests.last_page', 2));

    $this->get(route('guests.index', ['page' => 2]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('guests.data', 1)
            ->where('guests.current_page', 2));
});

test('unauthorized roles cannot bypass guest write routes', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $guest = Guest::factory()->create(['is_active' => true]);

    $this->actingAs($user);

    $this->get(route('guests.create'))->assertForbidden();
    $this->post(route('guests.store'), guestPayload())->assertForbidden();
    $this->get(route('guests.edit', $guest))->assertForbidden();
    $this->patch(route('guests.update', $guest), guestPayload())->assertForbidden();
    $this->patch(route('guests.status', $guest), ['is_active' => false])->assertForbidden();

    expect($guest->fresh()->is_active)->toBeTrue();
})->with([
    UserRole::Customer,
    UserRole::Housekeeping,
    UserRole::Maintenance,
]);

test('customer cannot deactivate a guest through status or update', function () {
    $guest = Guest::factory()->create(['is_active' => true]);
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $this->patch(route('guests.status', $guest), ['is_active' => false])->assertForbidden();

    $this->patch(route('guests.update', $guest), [
        ...guestPayload(),
        'first_name' => 'Ada',
        'is_active' => false,
    ])->assertForbidden();

    expect($guest->fresh()->is_active)->toBeTrue();
});

test('authorized staff can view guest profile with all props and stay data', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $survivingGuest = Guest::factory()->create(['first_name' => 'Primary', 'last_name' => 'Account']);
    $guest = Guest::factory()->create([
        'merged_into_guest_id' => $survivingGuest->id,
        'merged_at' => now(),
    ]);

    $response = $this->actingAs($admin)->get(route('guests.show', $guest));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/show')
            ->where('guest.id', $guest->id)
            ->where('guest.merged_into_guest_id', $survivingGuest->id)
            ->has('reservations.data')
            ->has('stats')
            ->has('financials')
            ->where('canEdit', true)
            ->where('canManage', true)
            ->where('canUpdateStayDetails', true)
        );
});

test('front desk can view guest profile but has canEdit false and canUpdateStayDetails true', function () {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guest = Guest::factory()->create();

    $response = $this->actingAs($frontDesk)->get(route('guests.show', $guest));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/show')
            ->where('guest.id', $guest->id)
            ->where('canEdit', false)
            ->where('canManage', false)
            ->where('canUpdateStayDetails', true)
        );
});

test('unauthorized users receive 403 when attempting to view guest profile', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $guest = Guest::factory()->create();

    $this->actingAs($user)
        ->get(route('guests.show', $guest))
        ->assertForbidden();
})->with([
    UserRole::Customer,
    UserRole::Housekeeping,
    UserRole::Maintenance,
]);

test('viewing non-existent guest profile returns 404', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)
        ->get('/guests/999999')
        ->assertNotFound();
});

function guestPayload(): array
{
    return [
        'first_name' => 'Ada',
        'last_name' => 'Lovelace',
        'email' => 'ada@example.com',
        'phone' => '555-1234',
        'address' => '12 Computing Lane',
        'city' => 'London',
        'country' => 'United Kingdom',
        'id_type' => GuestIdType::Passport->value,
        'id_number' => 'P1234567',
        'date_of_birth' => '1815-12-10',
        'notes' => 'Prefers a quiet room.',
        'is_active' => true,
    ];
}
