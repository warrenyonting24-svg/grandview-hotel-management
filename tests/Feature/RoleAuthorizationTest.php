<?php

use App\Models\Reservation;
use App\Models\User;
use App\UserRole;

function roleUser(UserRole $role): User
{
    return User::factory()->create(['role' => $role]);
}

test('exactly three roles are active in UserRole enum', function () {
    expect(UserRole::cases())->toBe([
        UserRole::Administrator,
        UserRole::ReservationStaff,
        UserRole::Customer,
    ]);
});

test('reservation staff can access reservation, customer, payment, and room listing routes', function () {
    $staff = roleUser(UserRole::ReservationStaff);

    $this->actingAs($staff);

    $this->get(route('dashboard'))->assertOk();
    $this->get(route('rooms.index'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('reservations.create'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('guests.create'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('payments.create'))->assertOk();
    $this->get(route('profile.edit'))->assertOk();

    $this->get(route('rooms.create'))->assertForbidden();
    $this->get(route('staff.index'))->assertForbidden();
    $this->get(route('admin.settings.index'))->assertForbidden();
});

test('administrator can access all management routes', function () {
    $admin = roleUser(UserRole::Administrator);

    $this->actingAs($admin);

    $this->get(route('dashboard'))->assertOk();
    $this->get(route('rooms.index'))->assertOk();
    $this->get(route('rooms.create'))->assertOk();
    $this->get(route('admin.room-types.index'))->assertOk();
    $this->get(route('admin.availability.index'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('reports.index'))->assertOk();
    $this->get(route('staff.index'))->assertOk();
    $this->get(route('admin.settings.index'))->assertOk();
    $this->get('/settings')->assertRedirect(route('profile.edit'));
});

test('customer is restricted to customer portal and cannot access staff or admin routes', function () {
    $customer = roleUser(UserRole::Customer);
    $otherCustomer = roleUser(UserRole::Customer);
    $ownedReservation = Reservation::factory()->create(['customer_id' => $customer->id]);
    $otherReservation = Reservation::factory()->create(['customer_id' => $otherCustomer->id]);

    $this->actingAs($customer);

    $this->get(route('dashboard'))->assertRedirect(route('customer.dashboard'));
    $this->get(route('customer.dashboard'))->assertOk();
    $this->get('/settings')->assertRedirect(route('profile.edit'));
    $this->get(route('profile.edit'))->assertOk();
    $this->get(route('customer.booking.create'))->assertOk();
    $this->get(route('customer.reservations.index'))->assertOk();
    $this->get(route('customer.reservations.show', $ownedReservation))->assertOk();
    $this->get(route('customer.reservations.show', $otherReservation))->assertNotFound();

    $this->get(route('rooms.index'))->assertForbidden();
    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('guests.index'))->assertForbidden();
    $this->get(route('payments.index'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('staff.index'))->assertForbidden();
});
