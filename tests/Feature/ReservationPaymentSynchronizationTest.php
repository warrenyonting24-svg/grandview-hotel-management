<?php

use App\Models\Guest;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;

beforeEach(function () {
    $this->admin = User::factory()->create([
        'role' => 'administrator',
    ]);

    $this->frontDesk = User::factory()->create([
        'role' => 'reservation_staff',
    ]);

    $this->customer = User::factory()->create([
        'role' => 'customer',
    ]);

    $this->room = Room::factory()->create([
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);

    $this->guest = Guest::factory()->create();

    $this->reservation = Reservation::factory()->create([
        'customer_id' => $this->customer->id,
        'guest_id' => $this->guest->id,
        'room_id' => $this->room->id,
        'status' => ReservationStatus::Pending,
        'total_amount' => 3900.00,
    ]);
});

test('approving reservation sets status to confirmed while pending payment remains pending', function () {
    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3900.00,
        'payment_method' => PaymentMethod::GCash,
        'status' => PaymentStatus::Pending,
        'reference_number' => 'GCASH-12345',
    ]);

    PaymentVerification::create([
        'payment_id' => $payment->id,
        'reservation_id' => $this->reservation->id,
        'status' => 'pending',
        'notes' => 'GCash online transfer',
    ]);

    $response = $this->actingAs($this->frontDesk)
        ->patch(route('reservations.approve', $this->reservation));

    $response->assertRedirect();

    $this->reservation->refresh();
    $payment->refresh();

    // Reservation is confirmed
    expect($this->reservation->status)->toBe(ReservationStatus::Confirmed);

    // Payment is NOT automatically marked as paid
    expect($payment->status)->toBe(PaymentStatus::Pending);

    // Computed payment status is pending_verification
    expect($this->reservation->payment_status)->toBe('pending_verification');
    expect((float) $this->reservation->total_paid)->toBe(0.0);
    expect((float) $this->reservation->remaining_balance)->toBe(3900.00);
});

test('verifying payment updates payment to paid, updates total_paid, and clears balance due', function () {
    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3900.00,
        'payment_method' => PaymentMethod::GCash,
        'status' => PaymentStatus::Pending,
        'reference_number' => 'GCASH-12345',
    ]);

    $verification = PaymentVerification::create([
        'payment_id' => $payment->id,
        'reservation_id' => $this->reservation->id,
        'status' => 'pending',
        'notes' => 'GCash online transfer',
    ]);

    // Approve reservation first
    $this->actingAs($this->frontDesk)
        ->patch(route('reservations.approve', $this->reservation));

    // Now verify the payment
    $response = $this->actingAs($this->frontDesk)
        ->post(route('payment-verifications.approve', $verification));

    $response->assertRedirect();

    $this->reservation->refresh();
    $payment->refresh();
    $verification->refresh();

    expect($this->reservation->status)->toBe(ReservationStatus::Confirmed);
    expect($payment->status)->toBe(PaymentStatus::Paid);
    expect($verification->status)->toBe('verified');
    expect($verification->verified_by_user_id)->toBe($this->frontDesk->id);

    // Computed status and balances are synchronized
    expect($this->reservation->payment_status)->toBe('paid');
    expect((float) $this->reservation->total_paid)->toBe(3900.00);
    expect((float) $this->reservation->remaining_balance)->toBe(0.0);
});

test('rejecting payment sets payment to rejected and preserves balance due', function () {
    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3900.00,
        'payment_method' => PaymentMethod::BankTransfer,
        'status' => PaymentStatus::Pending,
    ]);

    $verification = PaymentVerification::create([
        'payment_id' => $payment->id,
        'reservation_id' => $this->reservation->id,
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->frontDesk)
        ->post(route('payment-verifications.reject', $verification), [
            'rejection_reason' => 'Invalid bank transfer reference number',
        ]);

    $response->assertRedirect();

    $this->reservation->refresh();
    $payment->refresh();
    $verification->refresh();

    expect($payment->status)->toBe(PaymentStatus::Rejected);
    expect($verification->status)->toBe('rejected');
    expect($verification->rejection_reason)->toBe('Invalid bank transfer reference number');

    expect($this->reservation->payment_status)->toBe('rejected');
    expect((float) $this->reservation->total_paid)->toBe(0.0);
    expect((float) $this->reservation->remaining_balance)->toBe(3900.00);
});

test('partial payment calculates remaining balance and reports partially_paid status', function () {
    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 1500.00,
        'payment_method' => PaymentMethod::Cash,
        'status' => PaymentStatus::Paid,
    ]);

    $this->reservation->refresh();

    expect($this->reservation->payment_status)->toBe('partially_paid');
    expect((float) $this->reservation->total_paid)->toBe(1500.00);
    expect((float) $this->reservation->remaining_balance)->toBe(2400.00);
});

test('guest portal shows separated reservation and payment statuses with calculated amounts', function () {
    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3900.00,
        'payment_method' => PaymentMethod::GCash,
        'status' => PaymentStatus::Pending,
    ]);

    PaymentVerification::create([
        'payment_id' => $payment->id,
        'reservation_id' => $this->reservation->id,
        'status' => 'pending',
    ]);

    // Approve reservation
    $this->reservation->update(['status' => ReservationStatus::Confirmed]);

    $response = $this->actingAs($this->customer)
        ->get(route('customer.reservations.show', $this->reservation));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('booking/show')
        ->has('reservation', fn ($res) => $res
            ->where('status', 'confirmed')
            ->where('payment_status', 'pending_verification')
            ->where('total_paid', 0)
            ->where('remaining_balance', 3900)
            ->etc()
        )
    );
});
