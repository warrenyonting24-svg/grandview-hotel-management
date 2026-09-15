<?php

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// Role access
// ──────────────────────────────────────────────

test('super admin can access check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('checkinout.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('check-in-out/index')
            ->where('canManage', true));
});

test('admin can access check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('checkinout.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('check-in-out/index')
            ->where('canManage', true));
});

test('customer cannot access check-in/out operations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $this->get(route('checkinout.index'))->assertForbidden();

    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkout', $reservation))->assertForbidden();
});

test('housekeeping gets 403 on check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));

    $this->get(route('checkinout.index'))->assertForbidden();

    $reservation = Reservation::factory()->create();
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkout', $reservation))->assertForbidden();
});

test('maintenance gets 403 on check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));

    $this->get(route('checkinout.index'))->assertForbidden();

    $reservation = Reservation::factory()->create();
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkout', $reservation))->assertForbidden();
});

// ──────────────────────────────────────────────
// Check-in
// ──────────────────────────────────────────────

test('confirmed reservation can be checked in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))->assertRedirect();
});

test('check-in changes reservation status to checked in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation));

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
    expect($reservation->fresh()->checked_in_at)->not->toBeNull();
});

test('check-in changes room status to occupied', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation));

    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
});

test('duplicate check-in is blocked', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

test('cancelled reservation cannot be checked in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Cancelled]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

test('inactive room cannot be checked into', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => false]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

test('occupied room cannot be checked into', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

// ──────────────────────────────────────────────
// Check-out
// ──────────────────────────────────────────────

test('checked-in reservation can be checked out', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->patch(route('checkinout.checkout', $reservation))->assertRedirect();
});

test('check-out changes reservation status to checked out', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->patch(route('checkinout.checkout', $reservation));

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut);
    expect($reservation->fresh()->checked_out_at)->not->toBeNull();
});

test('check-out changes room status to available', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->patch(route('checkinout.checkout', $reservation));

    expect($room->fresh()->status)->toBe(RoomStatus::Available);
});

test('check-out preserves maintenance and cleaning room statuses', function (RoomStatus $status) {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => $status, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->patch(route('checkinout.checkout', $reservation))->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut)
        ->and($room->fresh()->status)->toBe($status);
})->with([RoomStatus::Maintenance, RoomStatus::Cleaning]);

test('checked-out reservations remain history and allow a new stay on checkout date', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $oldReservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => '2026-09-10',
        'check_out_date' => '2026-09-13',
    ]);

    $this->patch(route('checkinout.checkout', $oldReservation))->assertRedirect();

    $guest = Guest::factory()->create(['is_active' => true]);
    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-13',
        'check_out_date' => '2026-09-15',
        'adults' => 1,
    ])->assertRedirect();

    expect($oldReservation->fresh()->status)->toBe(ReservationStatus::CheckedOut)
        ->and(Reservation::where('room_id', $room->id)->count())->toBe(2)
        ->and($room->fresh()->status)->toBe(RoomStatus::Available);
});

test('duplicate check-out is blocked', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::CheckedOut]);

    $this->patch(route('checkinout.checkout', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

// ──────────────────────────────────────────────
// Search & lists
// ──────────────────────────────────────────────

test('search filters arrivals by guest name', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $today = Carbon::today()->toDateString();

    $guest1 = Guest::factory()->create(['first_name' => 'Alice', 'last_name' => 'Arrivals']);
    $guest2 = Guest::factory()->create(['first_name' => 'Bob', 'last_name' => 'Other']);

    Reservation::factory()->create([
        'guest_id' => $guest1->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);
    Reservation::factory()->create([
        'guest_id' => $guest2->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);

    $this->get(route('checkinout.index', ['search' => 'Alice']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('arrivals', 1)
            ->where('arrivals.0.guest.first_name', 'Alice'));
});

test("today's arrivals are displayed", function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $today = Carbon::today()->toDateString();
    $tomorrow = Carbon::tomorrow()->toDateString();

    $arrival = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);
    // Tomorrow — should not appear
    Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $tomorrow,
    ]);

    $this->get(route('checkinout.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('arrivals', 1)
            ->where('arrivals.0.id', $arrival->id));
});

test("today's departures are displayed", function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $today = Carbon::today()->toDateString();
    $tomorrow = Carbon::tomorrow()->toDateString();

    $departure = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_out_date' => $today,
    ]);
    // Tomorrow — should not appear
    Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_out_date' => $tomorrow,
    ]);

    $this->get(route('checkinout.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('departures', 1)
            ->where('departures.0.id', $departure->id));
});
