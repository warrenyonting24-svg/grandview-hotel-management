<?php

use App\GuestIdType;
use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    // Ensure fresh roles / matrices if needed
});

test('1. front desk users cannot update guest names', function (): void {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guest = Guest::factory()->create([
        'first_name' => 'OriginalFirst',
        'last_name' => 'OriginalLast',
    ]);

    $response = $this->actingAs($frontDesk)->patch(route('guests.update', $guest), [
        'first_name' => 'HackedFirst',
        'last_name' => 'HackedLast',
        'is_active' => true,
    ]);

    $response->assertForbidden();

    $guest->refresh();
    expect($guest->first_name)->toBe('OriginalFirst')
        ->and($guest->last_name)->toBe('OriginalLast');
});

test('2. front desk users cannot change email addresses or phone numbers', function (): void {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guest = Guest::factory()->create([
        'email' => 'legit.guest@example.com',
        'phone' => '+63-912-345-6789',
    ]);

    $response = $this->actingAs($frontDesk)->patch(route('guests.update', $guest), [
        'first_name' => $guest->first_name,
        'last_name' => $guest->last_name,
        'email' => 'hijacked@attacker.com',
        'phone' => '+63-999-999-9999',
        'is_active' => true,
    ]);

    $response->assertForbidden();

    $guest->refresh();
    expect($guest->email)->toBe('legit.guest@example.com')
        ->and($guest->phone)->toBe('+63-912-345-6789');
});

test('3. front desk users cannot change identification details', function (): void {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guest = Guest::factory()->create([
        'id_type' => GuestIdType::Passport,
        'id_number' => 'PASS-12345678',
    ]);

    $response = $this->actingAs($frontDesk)->patch(route('guests.update', $guest), [
        'first_name' => $guest->first_name,
        'last_name' => $guest->last_name,
        'id_type' => GuestIdType::DriverLicense->value,
        'id_number' => 'FORGED-ID-999',
        'is_active' => true,
    ]);

    $response->assertForbidden();

    $guest->refresh();
    expect($guest->id_type)->toBe(GuestIdType::Passport)
        ->and($guest->id_number)->toBe('PASS-12345678');
});

test('4. direct requests to protected update endpoints return 403 for front desk', function (): void {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guest = Guest::factory()->create();

    // GET /guests/{guest}/edit
    $this->actingAs($frontDesk)
        ->get(route('guests.edit', $guest))
        ->assertForbidden();

    // PUT/PATCH /guests/{guest}
    $this->actingAs($frontDesk)
        ->patch(route('guests.update', $guest), [
            'first_name' => 'Attempt',
            'last_name' => 'Update',
            'is_active' => true,
        ])
        ->assertForbidden();

    // PATCH /guests/{guest}/status
    $this->actingAs($frontDesk)
        ->patch(route('guests.status', $guest), [
            'is_active' => false,
        ])
        ->assertForbidden();

    // POST /guests/{guest}/merge
    $target = Guest::factory()->create();
    $this->actingAs($frontDesk)
        ->post(route('guests.merge', $guest), [
            'target_guest_id' => $target->id,
            'reason' => 'Unauthorized attempt',
            'confirm' => true,
        ])
        ->assertForbidden();
});

test('5. unauthorized users cannot modify another guests record by changing the guest ID (IDOR protection)', function (): void {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guestA = Guest::factory()->create(['first_name' => 'Alice']);
    $guestB = Guest::factory()->create(['first_name' => 'Bob']);

    // Attempt to tamper with Guest A
    $this->actingAs($frontDesk)
        ->patch(route('guests.update', $guestA), [
            'first_name' => 'MaliciousA',
            'last_name' => 'MaliciousA',
            'is_active' => true,
        ])
        ->assertForbidden();

    // Attempt to tamper with Guest B
    $this->actingAs($frontDesk)
        ->patch(route('guests.update', $guestB), [
            'first_name' => 'MaliciousB',
            'last_name' => 'MaliciousB',
            'is_active' => true,
        ])
        ->assertForbidden();

    expect($guestA->fresh()->first_name)->toBe('Alice')
        ->and($guestB->fresh()->first_name)->toBe('Bob');
});

test('6. authorized managers and admins can perform the operations allowed by configured permissions', function (): void {
    $manager = User::factory()->create(['role' => UserRole::Manager]);
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $guest1 = Guest::factory()->create();
    $guest2 = Guest::factory()->create();

    // Manager can access edit view and update guest info
    $this->actingAs($manager)
        ->get(route('guests.edit', $guest1))
        ->assertOk();

    $this->actingAs($manager)
        ->patch(route('guests.update', $guest1), [
            'first_name' => 'ManagerUpdated',
            'last_name' => $guest1->last_name,
            'email' => 'manager.updated@example.com',
            'phone' => '+63-911-111-1111',
            'is_active' => true,
        ])
        ->assertRedirect(route('guests.show', $guest1));

    expect($guest1->fresh()->first_name)->toBe('ManagerUpdated')
        ->and($guest1->fresh()->email)->toBe('manager.updated@example.com');

    // Admin can update guest info
    $this->actingAs($admin)
        ->patch(route('guests.update', $guest2), [
            'first_name' => 'AdminUpdated',
            'last_name' => $guest2->last_name,
            'is_active' => true,
        ])
        ->assertRedirect(route('guests.show', $guest2));

    expect($guest2->fresh()->first_name)->toBe('AdminUpdated');

    // Super Admin can toggle active status
    $this->actingAs($superAdmin)
        ->patch(route('guests.status', $guest2), ['is_active' => false])
        ->assertRedirect();

    expect($guest2->fresh()->is_active)->toBeFalse();
});

test('7. customers cannot edit other customers or guest records', function (): void {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $guest = Guest::factory()->create();

    $this->actingAs($customer)
        ->get(route('guests.index'))
        ->assertForbidden();

    $this->actingAs($customer)
        ->get(route('guests.show', $guest))
        ->assertForbidden();

    $this->actingAs($customer)
        ->get(route('guests.edit', $guest))
        ->assertForbidden();

    $this->actingAs($customer)
        ->patch(route('guests.update', $guest), [
            'first_name' => 'CustomerHacked',
            'last_name' => 'CustomerHacked',
            'is_active' => true,
        ])
        ->assertForbidden();

    $this->actingAs($customer)
        ->patch(route('guests.stay-details', $guest), [
            'notes' => 'Customer injected note',
        ])
        ->assertForbidden();

    expect($guest->fresh()->first_name)->not->toBe('CustomerHacked');
});

test('8. authorized front desk workflows including search, checkin, and stay details still work', function (): void {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guest = Guest::factory()->create([
        'first_name' => 'ReceptionSearchGuest',
        'notes' => 'Initial note',
    ]);
    $room = Room::factory()->create(['room_number' => '404']);
    $reservation = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
    ]);

    // Front Desk can search guest registry
    $this->actingAs($frontDesk)
        ->get(route('guests.index', ['search' => 'ReceptionSearchGuest']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/index')
            ->where('canView', true)
            ->where('canEdit', false)
            ->where('canUpdateStayDetails', true)
            ->has('guests.data', 1)
        );

    // Front Desk can view guest profile
    $this->actingAs($frontDesk)
        ->get(route('guests.show', $guest))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/show')
            ->where('canView', true)
            ->where('canEdit', false)
            ->where('canUpdateStayDetails', true)
        );

    // Front Desk can update operational stay details/notes
    $this->actingAs($frontDesk)
        ->patch(route('guests.stay-details', $guest), [
            'notes' => 'Guest requests high floor away from elevator. Allergic to down feathers.',
            // Malicious payload attempting to alter sensitive data should be ignored
            'first_name' => 'AttemptedNameChange',
            'email' => 'attempted@email.com',
            'id_number' => 'FAKE-ID-999',
        ])
        ->assertRedirect();

    $guest->refresh();
    expect($guest->notes)->toBe('Guest requests high floor away from elevator. Allergic to down feathers.')
        ->and($guest->first_name)->toBe('ReceptionSearchGuest')
        ->and($guest->email)->not->toBe('attempted@email.com');

    // Front Desk can access Check In / Check Out operations
    $this->actingAs($frontDesk)
        ->get(route('checkinout.index'))
        ->assertOk();
});

test('9. frontend receives exact permission flags to hide edit and show stay details', function (): void {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $manager = User::factory()->create(['role' => UserRole::Manager]);
    $guest = Guest::factory()->create();

    // Front Desk props: cannot edit, can view, can update stay details
    $this->actingAs($frontDesk)
        ->get(route('guests.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/index')
            ->where('canEdit', false)
            ->where('canManage', false)
            ->where('canView', true)
            ->where('canUpdateStayDetails', true)
        );

    // Manager props: can edit and manage
    $this->actingAs($manager)
        ->get(route('guests.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/index')
            ->where('canEdit', true)
            ->where('canManage', true)
            ->where('canView', true)
        );
});
