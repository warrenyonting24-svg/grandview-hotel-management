<?php

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

test('administrator and reservation staff can view payments while customer receives 403', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]))
        ->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/index'));

    $this->actingAs(User::factory()->create(['role' => UserRole::ReservationStaff]))
        ->get(route('payments.index'))
        ->assertOk();

    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]))
        ->get(route('payments.index'))
        ->assertForbidden();
});

test('administrator and reservation staff can open payment creation form and record payment', function () {
    $staff = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'total_amount' => 5000,
    ]);

    $this->actingAs($staff)
        ->get(route('payments.create', ['reservation_id' => $reservation->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/create'));

    $this->actingAs($staff)
        ->post(route('payments.store'), [
            'reservation_id' => $reservation->id,
            'amount' => 2000,
            'payment_method' => PaymentMethod::Cash->value,
            'payment_date' => now()->toDateString(),
            'reference_number' => 'CASH-001',
            'notes' => 'Partial deposit',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'amount' => '2000.00',
        'payment_method' => PaymentMethod::Cash->value,
        'status' => PaymentStatus::Paid->value,
    ]);
});

test('overpayment and payments on cancelled reservations are rejected', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $active = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'total_amount' => 3000,
    ]);
    $cancelled = Reservation::factory()->create([
        'status' => ReservationStatus::Cancelled,
        'total_amount' => 3000,
    ]);

    $this->actingAs($admin)
        ->post(route('payments.store'), [
            'reservation_id' => $active->id,
            'amount' => 4500,
            'payment_method' => PaymentMethod::Cash->value,
            'payment_date' => now()->toDateString(),
        ])
        ->assertSessionHasErrors('amount');

    $this->actingAs($admin)
        ->post(route('payments.store'), [
            'reservation_id' => $cancelled->id,
            'amount' => 1000,
            'payment_method' => PaymentMethod::Cash->value,
            'payment_date' => now()->toDateString(),
        ])
        ->assertSessionHasErrors('reservation_id');
});

test('administrator can refund a paid payment while reservation staff cannot', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $staff = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);
    $payment = Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 2500,
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($staff)
        ->post(route('payments.refund', $payment), ['reason' => 'Unauthorized refund'])
        ->assertForbidden();

    $this->actingAs($admin)
        ->post(route('payments.refund', $payment), ['reason' => 'Guest cancelled early'])
        ->assertRedirect();

    expect($payment->fresh()->status)->toBe(PaymentStatus::Refunded);
});

test('administrator and reservation staff can view payment receipt', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $staff = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $reservation = Reservation::factory()->create(['total_amount' => 4000]);
    $payment = Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 4000,
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)
        ->get(route('payments.receipt', $payment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/documents/receipt'));

    $this->actingAs($staff)
        ->get(route('payments.receipt', $payment))
        ->assertOk();

    $this->actingAs($customer)
        ->get(route('payments.receipt', $payment))
        ->assertForbidden();
});
