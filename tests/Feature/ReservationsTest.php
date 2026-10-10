<?php

use App\Models\Guest;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('super admin can view reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/index')
            ->where('canManage', true));
});

test('admin can view reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/index')
            ->where('canManage', true));
});

test('admin can view reservations as an operational user', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/index')
            ->where('canManage', true));
});

test('reservation details receive the associated room image', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['image_path' => 'rooms/deluxe.webp']);
    $reservation = Reservation::factory()->create(['room_id' => $room->id]);

    $this->get(route('reservations.show', $reservation))
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/show')
            ->where('reservation.room.image_url', Storage::disk('public')->url('rooms/deluxe.webp')));
});

test('customer cannot access administrative reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $reservation = Reservation::factory()->create();

    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('reservations.show', $reservation))->assertForbidden();
    $this->get(route('reservations.create'))->assertForbidden();
    $this->post(route('reservations.store'), reservationPayload())->assertForbidden();
    $this->get(route('reservations.edit', $reservation))->assertForbidden();
    $this->patch(route('reservations.update', $reservation), reservationPayload())->assertForbidden();
    $this->patch(route('reservations.cancel', $reservation))->assertForbidden();
    $this->patch(route('reservations.approve', $reservation))->assertForbidden();
});

test('housekeeping cannot access reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));
    $reservation = Reservation::factory()->create();

    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('reservations.show', $reservation))->assertForbidden();
    $this->get(route('reservations.create'))->assertForbidden();
    $this->post(route('reservations.store'), reservationPayload())->assertForbidden();
});

test('maintenance cannot access reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));
    $reservation = Reservation::factory()->create();

    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('reservations.show', $reservation))->assertForbidden();
    $this->get(route('reservations.create'))->assertForbidden();
    $this->post(route('reservations.store'), reservationPayload())->assertForbidden();
});

test('super admin can create a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true, 'price_per_night' => 2000]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-10-01',
        'check_out_date' => '2026-10-04',
        'adults' => 2,
        'children' => 0,
    ])->assertRedirect(route('reservations.index'));

    $this->assertDatabaseHas('reservations', [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'number_of_nights' => 3,
        'price_per_night' => 2000,
        'total_amount' => 6000,
        'status' => 'confirmed',
    ]);

    expect($room->fresh()->status)->toBe(RoomStatus::Available);
});

test('admin can create a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-11-01',
        'check_out_date' => '2026-11-03',
        'adults' => 1,
    ])->assertRedirect();

    expect(Reservation::where('guest_id', $guest->id)->exists())->toBeTrue();
});

test('admin can create a reservation as an operational user', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-12-01',
        'check_out_date' => '2026-12-05',
        'adults' => 2,
    ])->assertRedirect();

    expect(Reservation::where('guest_id', $guest->id)->exists())->toBeTrue();
});

test('sequential reservations receive unique generated numbers', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $rooms = Room::factory()->count(2)->create(['is_active' => true]);

    foreach ($rooms as $index => $room) {
        $this->post(route('reservations.store'), [
            'guest_id' => $guest->id,
            'room_id' => $room->id,
            'check_in_date' => now()->addDays($index + 1)->toDateString(),
            'check_out_date' => now()->addDays($index + 3)->toDateString(),
            'adults' => 1,
        ])->assertRedirect();
    }

    $numbers = Reservation::query()->pluck('reservation_number');

    expect($numbers)->toHaveCount(2)
        ->and($numbers->unique())->toHaveCount(2)
        ->and($numbers->every(fn (string $number): bool => preg_match('/^RES-\d{5}$/', $number) === 1))->toBeTrue();
});

test('existing reservation numbers remain unchanged', function () {
    $reservation = Reservation::factory()->create(['reservation_number' => 'RES-40404']);

    expect($reservation->fresh()->reservation_number)->toBe('RES-40404');
});

test('reservation number generation skips an existing formatted number', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    Reservation::factory()->create(['reservation_number' => 'RES-00002']);
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2027-01-01',
        'check_out_date' => '2027-01-03',
        'adults' => 1,
    ])->assertRedirect();

    $reservation = Reservation::query()->where('room_id', $room->id)->sole();

    expect($reservation->reservation_number)->toBe('RES-00003');
});

test('customer cannot create a reservation through the administrative route', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $this->post(route('reservations.store'), reservationPayload())->assertForbidden();
});

test('super admin can edit a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $reservation = Reservation::factory()->create(['adults' => 1]);

    $this->patch(route('reservations.update', $reservation), [
        'guest_id' => $reservation->guest_id,
        'room_id' => $reservation->room_id,
        'check_in_date' => $reservation->check_in_date->toDateString(),
        'check_out_date' => $reservation->check_out_date->toDateString(),
        'adults' => 3,
        'special_requests' => 'Quiet room please',
    ])->assertRedirect();

    expect($reservation->fresh()->adults)->toBe(3)
        ->and($reservation->fresh()->special_requests)->toBe('Quiet room please');
});

test('admin can edit a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['adults' => 1]);

    $this->patch(route('reservations.update', $reservation), [
        'guest_id' => $reservation->guest_id,
        'room_id' => $reservation->room_id,
        'check_in_date' => $reservation->check_in_date->toDateString(),
        'check_out_date' => $reservation->check_out_date->toDateString(),
        'adults' => 2,
    ])->assertRedirect();

    expect($reservation->fresh()->adults)->toBe(2);
});

test('admin can edit a reservation as an operational user', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['adults' => 1]);

    $this->patch(route('reservations.update', $reservation), [
        'guest_id' => $reservation->guest_id,
        'room_id' => $reservation->room_id,
        'check_in_date' => $reservation->check_in_date->toDateString(),
        'check_out_date' => $reservation->check_out_date->toDateString(),
        'adults' => 2,
    ])->assertRedirect();

    expect($reservation->fresh()->adults)->toBe(2);
});

test('reservation edits cannot change the operational status', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);

    $this->patch(route('reservations.update', $reservation), [
        'guest_id' => $reservation->guest_id,
        'room_id' => $reservation->room_id,
        'check_in_date' => $reservation->check_in_date->toDateString(),
        'check_out_date' => $reservation->check_out_date->toDateString(),
        'adults' => $reservation->adults,
        'status' => ReservationStatus::CheckedIn->value,
    ])->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed)
        ->and(Room::findOrFail($reservation->room_id)->status)->toBe(RoomStatus::Available);
});

test('customer cannot edit a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $reservation = Reservation::factory()->create();

    $this->patch(route('reservations.update', $reservation), reservationPayload())->assertForbidden();
});

test('super admin can cancel a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);

    $this->patch(route('reservations.cancel', $reservation))->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Cancelled);
});

test('admin can cancel a pending reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Pending]);

    $this->patch(route('reservations.cancel', $reservation))->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Cancelled);
});

test('admin can cancel a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);

    $this->patch(route('reservations.cancel', $reservation))->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Cancelled);
});

test('admin can cancel a reservation as an operational user', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);

    $this->patch(route('reservations.cancel', $reservation))->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Cancelled);
});

test('customer cannot cancel a reservation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);

    $this->patch(route('reservations.cancel', $reservation))->assertForbidden();
    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed);
});

test('customer cannot cancel a reservation they did not book', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);

    $this->patch(route('reservations.cancel', $reservation))->assertForbidden();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed);
});

test('checked in, checked out, and cancelled reservations cannot be cancelled', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    foreach ([
        ReservationStatus::CheckedIn,
        ReservationStatus::CheckedOut,
        ReservationStatus::Cancelled,
    ] as $status) {
        $reservation = Reservation::factory()->create(['status' => $status]);

        $this->patch(route('reservations.cancel', $reservation))
            ->assertSessionHasErrors('status');

        expect($reservation->fresh()->status)->toBe($status);
    }
});

test('check-out must be after check-in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-10-05',
        'check_out_date' => '2026-10-05',
        'adults' => 1,
    ])->assertSessionHasErrors(['check_out_date']);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-10-05',
        'check_out_date' => '2026-10-02',
        'adults' => 1,
    ])->assertSessionHasErrors(['check_out_date']);
});

test('total amount and number of nights are calculated correctly', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true, 'price_per_night' => 2500]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-18',
        'adults' => 2,
    ])->assertRedirect();

    $reservation = Reservation::where('guest_id', $guest->id)->first();
    expect($reservation->number_of_nights)->toBe(3)
        ->and((float) $reservation->price_per_night)->toEqual(2500.00)
        ->and((float) $reservation->total_amount)->toEqual(7500.00);
});

test('overlapping reservations for the same room are rejected', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest1 = Guest::factory()->create(['is_active' => true]);
    $guest2 = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true, 'room_number' => '301']);

    Reservation::factory()->create([
        'guest_id' => $guest1->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-18',
        'status' => ReservationStatus::Confirmed,
    ]);

    // Overlap: Sept 16 - 19
    $this->post(route('reservations.store'), [
        'guest_id' => $guest2->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-16',
        'check_out_date' => '2026-09-19',
        'adults' => 1,
    ])->assertSessionHasErrors(['room_id']);

    // Overlap: Sept 14 - 16
    $this->post(route('reservations.store'), [
        'guest_id' => $guest2->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-14',
        'check_out_date' => '2026-09-16',
        'adults' => 1,
    ])->assertSessionHasErrors(['room_id']);

    // Non-overlapping: Sept 18 - 20 (checkout date of first reservation can be checkin of next)
    $this->post(route('reservations.store'), [
        'guest_id' => $guest2->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-18',
        'check_out_date' => '2026-09-20',
        'adults' => 1,
    ])->assertRedirect();
});

test('reservation overlap boundaries reject all intersections but allow adjacent and different-room stays', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['room_number' => '101']);
    $otherRoom = Room::factory()->create(['room_number' => '102']);
    $existingGuest = Guest::factory()->create(['is_active' => true]);
    $guest = Guest::factory()->create(['is_active' => true]);

    Reservation::factory()->create([
        'guest_id' => $existingGuest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-13',
        'check_out_date' => '2026-09-15',
        'status' => ReservationStatus::Confirmed,
    ]);

    foreach ([
        ['2026-09-13', '2026-09-15'],
        ['2026-09-14', '2026-09-16'],
        ['2026-09-12', '2026-09-14'],
        ['2026-09-12', '2026-09-16'],
    ] as [$checkIn, $checkOut]) {
        $this->post(route('reservations.store'), [
            'guest_id' => $guest->id,
            'room_id' => $room->id,
            'check_in_date' => $checkIn,
            'check_out_date' => $checkOut,
            'adults' => 1,
        ])->assertSessionHasErrors('room_id');
    }

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-17',
        'adults' => 1,
    ])->assertRedirect();

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $otherRoom->id,
        'check_in_date' => '2026-09-13',
        'check_out_date' => '2026-09-15',
        'adults' => 1,
    ])->assertRedirect();
});

test('cancelled reservation does not block room availability', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest1 = Guest::factory()->create(['is_active' => true]);
    $guest2 = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true]);

    Reservation::factory()->create([
        'guest_id' => $guest1->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-18',
        'status' => ReservationStatus::Cancelled,
    ]);

    // Same dates should succeed since existing is Cancelled
    $this->post(route('reservations.store'), [
        'guest_id' => $guest2->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-18',
        'adults' => 1,
    ])->assertRedirect();

    expect(Reservation::where('guest_id', $guest2->id)->exists())->toBeTrue();
});

test('inactive rooms cannot be reserved', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => false]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-10-01',
        'check_out_date' => '2026-10-03',
        'adults' => 1,
    ])->assertSessionHasErrors(['room_id']);
});

test('inactive guests cannot be reserved', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest = Guest::factory()->create(['is_active' => false]);
    $room = Room::factory()->create(['is_active' => true]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-10-01',
        'check_out_date' => '2026-10-03',
        'adults' => 1,
    ])->assertSessionHasErrors(['guest_id']);
});

test('cancelled reservation cannot be edited', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Cancelled]);

    $this->get(route('reservations.edit', $reservation))->assertForbidden();

    $this->patch(route('reservations.update', $reservation), [
        'guest_id' => $reservation->guest_id,
        'room_id' => $reservation->room_id,
        'check_in_date' => $reservation->check_in_date->toDateString(),
        'check_out_date' => $reservation->check_out_date->toDateString(),
        'adults' => 2,
    ])->assertForbidden();
});

test('search filters reservations by reservation number, guest name, email, and room', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest1 = Guest::factory()->create(['first_name' => 'Grace', 'last_name' => 'Hopper', 'email' => 'grace@navy.mil']);
    $room1 = Room::factory()->create(['room_number' => '404']);
    $res1 = Reservation::factory()->create([
        'guest_id' => $guest1->id,
        'room_id' => $room1->id,
        'reservation_number' => 'RES-40404',
    ]);

    $guest2 = Guest::factory()->create(['first_name' => 'Margaret', 'last_name' => 'Hamilton', 'email' => 'margaret@apollo.org']);
    $room2 = Room::factory()->create(['room_number' => '505']);
    $res2 = Reservation::factory()->create([
        'guest_id' => $guest2->id,
        'room_id' => $room2->id,
        'reservation_number' => 'RES-50505',
    ]);

    $this->get(route('reservations.index', ['search' => 'RES-40404']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('reservations.data', 1)
            ->where('reservations.data.0.reservation_number', 'RES-40404'));

    $this->get(route('reservations.index', ['search' => 'Hamilton']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('reservations.data', 1)
            ->where('reservations.data.0.reservation_number', 'RES-50505'));

    $this->get(route('reservations.index', ['search' => 'grace@navy.mil']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('reservations.data', 1)
            ->where('reservations.data.0.reservation_number', 'RES-40404'));

    $this->get(route('reservations.index', ['search' => '505']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('reservations.data', 1)
            ->where('reservations.data.0.reservation_number', 'RES-50505'));
});

test('filter by status and check-in date', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $resConfirmed = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => '2026-10-10',
    ]);
    $resCheckedIn = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => '2026-10-12',
    ]);

    $this->get(route('reservations.index', ['status' => 'confirmed']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservations.data.0.status', 'confirmed'));

    $this->get(route('reservations.index', ['check_in_date' => '2026-10-12']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservations.data.0.id', $resCheckedIn->id));
});

test('pagination returns correct slice', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    Reservation::factory()->count(16)->create();

    $this->get(route('reservations.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('reservations.data', 15)
            ->where('reservations.last_page', 2));
});

test('unified booking creates a new guest and payment without occupying the room', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['price_per_night' => 2500, 'status' => RoomStatus::Available]);

    $this->post(route('reservations.store'), [
        'guest_mode' => 'new',
        'room_id' => $room->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-17',
        'adults' => 2,
        'amount_paid' => 2000,
        'payment_method' => 'cash',
        'payment_date' => '2026-09-11',
        'guest_first_name' => 'John',
        'guest_last_name' => 'Doe',
        'guest_email' => 'john@example.test',
    ])->assertRedirect(route('reservations.index'));

    $guest = Guest::where('email', 'john@example.test')->firstOrFail();
    $reservation = Reservation::where('guest_id', $guest->id)->firstOrFail();

    expect($reservation->status)->toBe(ReservationStatus::Confirmed)
        ->and($reservation->number_of_nights)->toBe(2)
        ->and((float) $reservation->total_amount)->toBe(5000.0)
        ->and((float) $reservation->remaining_balance)->toBe(3000.0);
    expect(Payment::where('reservation_id', $reservation->id)->value('amount'))->toBe('2000.00');
    expect($room->fresh()->status)->toBe(RoomStatus::Available);
});

test('unified booking reuses an existing guest without creating a duplicate', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $guest = Guest::factory()->create(['email' => 'existing@example.test']);
    $room = Room::factory()->create();

    $this->post(route('reservations.store'), [
        'guest_mode' => 'existing',
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-20',
        'check_out_date' => '2026-09-22',
        'adults' => 1,
        'amount_paid' => 0,
    ])->assertRedirect();

    expect(Guest::where('email', 'existing@example.test')->count())->toBe(1)
        ->and(Reservation::where('guest_id', $guest->id)->count())->toBe(1)
        ->and(Payment::count())->toBe(0);
});

test('unified booking rejects an occupied room without partial writes', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $guest = Guest::factory()->create();
    $room = Room::factory()->create(['status' => RoomStatus::Occupied]);

    $this->post(route('reservations.store'), [
        'guest_mode' => 'existing',
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => now()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
        'adults' => 1,
        'amount_paid' => 100,
        'payment_method' => 'cash',
    ])->assertSessionHasErrors(['room_id']);

    expect(Reservation::count())->toBe(0)
        ->and(Payment::count())->toBe(0)
        ->and($room->fresh()->status)->toBe(RoomStatus::Occupied);
});

test('admin can approve a pending reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Pending,
    ]);

    $this->actingAs($admin)
        ->patch(route('reservations.approve', $reservation))
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed);
});

test('super admin can approve a pending reservation', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Pending,
    ]);

    $this->actingAs($superAdmin)
        ->patch(route('reservations.approve', $reservation))
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed);
});

test('approval fails if reservation is already confirmed or cancelled', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $confirmed = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);
    $this->actingAs($admin)
        ->patch(route('reservations.approve', $confirmed))
        ->assertSessionHasErrors(['status']);

    $cancelled = Reservation::factory()->create(['status' => ReservationStatus::Cancelled]);
    $this->actingAs($admin)
        ->patch(route('reservations.approve', $cancelled))
        ->assertSessionHasErrors(['status']);
});

test('approval re-checks room availability and fails when an overlapping reservation exists', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $room = Room::factory()->create(['status' => RoomStatus::Available]);

    $checkIn = '2026-11-01';
    $checkOut = '2026-11-05';

    $pending = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Pending,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
    ]);

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => '2026-11-02',
        'check_out_date' => '2026-11-04',
    ]);

    $this->actingAs($admin)
        ->patch(route('reservations.approve', $pending))
        ->assertSessionHasErrors(['room_id']);

    expect($pending->fresh()->status)->toBe(ReservationStatus::Pending);
});

function reservationPayload(): array
{
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true]);

    return [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-10-15',
        'check_out_date' => '2026-10-18',
        'adults' => 2,
        'children' => 0,
    ];
}
