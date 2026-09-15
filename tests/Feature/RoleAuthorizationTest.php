<?php

use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;

function roleUser(UserRole $role): User
{
    return User::factory()->create(['role' => $role]);
}

test('front desk can access daily hotel operations but not management surfaces', function () {
    $frontDesk = roleUser(UserRole::FrontDesk);

    $this->actingAs($frontDesk);

    $this->get(route('dashboard'))->assertOk();
    $this->get(route('rooms.index'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('reservations.create'))->assertOk();
    $this->get(route('checkinout.index'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('guests.create'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('payments.create'))->assertOk();

    $this->get(route('rooms.create'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('staff.index'))->assertForbidden();
    $this->get('/settings')->assertForbidden();
    $this->get(route('profile.edit'))->assertForbidden();
});

test('front desk cannot use room management or staff writes directly', function () {
    $frontDesk = roleUser(UserRole::FrontDesk);
    $room = Room::factory()->create();
    $staffUser = roleUser(UserRole::Admin);

    $this->actingAs($frontDesk);

    $this->post(route('rooms.store'), [])->assertForbidden();
    $this->get(route('rooms.edit', $room))->assertForbidden();
    $this->patch(route('rooms.update', $room), [])->assertForbidden();
    $this->get(route('staff.create'))->assertForbidden();
    $this->get(route('staff.edit', $staffUser))->assertForbidden();
    $this->patch(route('staff.status', $staffUser))->assertForbidden();
});

test('front desk can perform an existing check-in operation', function () {
    $frontDesk = roleUser(UserRole::FrontDesk);
    $room = Room::factory()->create([
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->actingAs($frontDesk)
        ->patch(route('checkinout.checkin', $reservation))
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
});

test('admin can access hotel operations and settings but not staff administration', function () {
    $admin = roleUser(UserRole::Admin);

    $this->actingAs($admin);

    $this->get(route('dashboard'))->assertOk();
    $this->get(route('rooms.create'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('reports.index'))->assertOk();
    $this->get(route('profile.edit'))->assertOk();
    $this->get(route('staff.index'))->assertForbidden();
});

test('super admin can access staff administration and all existing management routes', function () {
    $superAdmin = roleUser(UserRole::SuperAdmin);

    $this->actingAs($superAdmin);

    $this->get(route('dashboard'))->assertOk();
    $this->get(route('rooms.create'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('checkinout.index'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('reports.index'))->assertOk();
    $this->get(route('staff.index'))->assertOk();
    $this->get('/settings')->assertRedirect(route('profile.edit'));
});

test('customer is restricted to customer pages and cannot access staff or management routes', function () {
    $customer = roleUser(UserRole::Customer);
    $otherCustomer = roleUser(UserRole::Customer);
    $ownedReservation = Reservation::factory()->create(['customer_id' => $customer->id]);
    $otherReservation = Reservation::factory()->create(['customer_id' => $otherCustomer->id]);

    $this->actingAs($customer);

    $this->get(route('dashboard'))->assertOk();
    $this->get(route('rooms.index'))->assertOk();
    $this->get('/settings')->assertRedirect(route('profile.edit'));
    $this->get(route('profile.edit'))->assertOk();
    $this->get(route('customer.booking.create'))->assertOk();
    $this->get(route('customer.reservations.index'))->assertOk();
    $this->get(route('customer.reservations.show', $ownedReservation))->assertOk();
    $this->get(route('customer.reservations.show', $otherReservation))->assertNotFound();

    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('checkinout.index'))->assertForbidden();
    $this->get(route('guests.index'))->assertForbidden();
    $this->get(route('payments.index'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('staff.index'))->assertForbidden();
});
