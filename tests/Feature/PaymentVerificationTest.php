<?php

use App\Models\AuditLog;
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
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->admin = User::factory()->create([
        'role' => 'admin',
    ]);

    $this->frontDesk = User::factory()->create([
        'role' => 'front_desk',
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
        'total_amount' => 5000,
    ]);

    $this->payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 5000,
        'payment_method' => PaymentMethod::BankTransfer,
        'status' => PaymentStatus::Pending,
        'reference_number' => 'BDO-REF-123456',
    ]);

    $this->verification = PaymentVerification::create([
        'payment_id' => $this->payment->id,
        'reservation_id' => $this->reservation->id,
        'status' => 'pending',
        'notes' => 'Customer online transfer pending review',
    ]);
});

test('staff and admin can view payment verifications list', function () {
    $this->actingAs($this->frontDesk)
        ->get(route('payment-verifications.index'))
        ->assertOk();

    $this->actingAs($this->admin)
        ->get(route('payment-verifications.index'))
        ->assertOk();
});

test('customers cannot view payment verifications list', function () {
    $this->actingAs($this->customer)
        ->get(route('payment-verifications.index'))
        ->assertForbidden();
});

test('authorized staff can approve a pending payment verification', function () {
    $response = $this->actingAs($this->frontDesk)
        ->post(route('payment-verifications.approve', $this->verification), [
            'notes' => 'Confirmed in BDO business account',
        ]);

    $response->assertRedirect();

    $this->verification->refresh();
    expect($this->verification->status)->toBe('verified')
        ->and($this->verification->verified_by_user_id)->toBe($this->frontDesk->id)
        ->and($this->verification->verified_at)->not->toBeNull();

    $this->payment->refresh();
    expect($this->payment->status)->toBe(PaymentStatus::Paid);

    // Reservation should be confirmed
    $this->reservation->refresh();
    expect($this->reservation->status)->toBe(ReservationStatus::Confirmed);

    // Audit log should be recorded
    $log = AuditLog::where('action', 'payment.verified')->latest('id')->first();
    expect($log)->not->toBeNull()
        ->and($log->user_id)->toBe($this->frontDesk->id)
        ->and($log->auditable_id)->toBe($this->verification->id);
});

test('authorized staff can reject a pending payment verification with reason', function () {
    $response = $this->actingAs($this->frontDesk)
        ->post(route('payment-verifications.reject', $this->verification), [
            'rejection_reason' => 'Invalid bank reference code provided',
            'notes' => 'Contacted guest to submit valid receipt',
        ]);

    $response->assertRedirect();

    $this->verification->refresh();
    expect($this->verification->status)->toBe('rejected')
        ->and($this->verification->rejection_reason)->toBe('Invalid bank reference code provided')
        ->and($this->verification->verified_by_user_id)->toBe($this->frontDesk->id);

    $this->payment->refresh();
    expect($this->payment->status)->toBe(PaymentStatus::Rejected);

    // Audit log should be recorded
    $log = AuditLog::where('action', 'payment.rejected')->latest('id')->first();
    expect($log)->not->toBeNull()
        ->and($log->user_id)->toBe($this->frontDesk->id)
        ->and($log->auditable_id)->toBe($this->verification->id);
});

test('rejection requires a valid reason', function () {
    $this->actingAs($this->frontDesk)
        ->post(route('payment-verifications.reject', $this->verification), [
            'rejection_reason' => '',
        ])
        ->assertSessionHasErrors(['rejection_reason']);
});

test('cannot approve an already rejected payment', function () {
    $this->verification->update(['status' => 'rejected', 'rejection_reason' => 'Invalid receipt']);
    $this->payment->update(['status' => PaymentStatus::Rejected]);

    $response = $this->actingAs($this->frontDesk)
        ->post(route('payment-verifications.approve', $this->verification));

    $response->assertRedirect();
    $this->verification->refresh();
    expect($this->verification->status)->toBe('rejected');
    $this->payment->refresh();
    expect($this->payment->status)->toBe(PaymentStatus::Rejected);
});

test('cannot reject an already verified payment', function () {
    $this->verification->update(['status' => 'verified', 'verified_at' => now(), 'verified_by_user_id' => $this->frontDesk->id]);
    $this->payment->update(['status' => PaymentStatus::Paid]);

    $response = $this->actingAs($this->frontDesk)
        ->post(route('payment-verifications.reject', $this->verification), [
            'rejection_reason' => 'Too late to reject',
        ]);

    $response->assertRedirect();
    $this->verification->refresh();
    expect($this->verification->status)->toBe('verified');
    $this->payment->refresh();
    expect($this->payment->status)->toBe(PaymentStatus::Paid);
});

test('customer cannot submit a second payment while another is pending verification', function () {
    $response = $this->actingAs($this->customer)
        ->post(route('customer.reservations.payments.store', $this->reservation), [
            'amount' => 1000,
            'payment_method' => PaymentMethod::GCash->value,
            'reference_number' => 'GCASH-999999',
        ]);

    $response->assertSessionHasErrors(['amount']);
});

test('customer cannot reuse an existing active reference number', function () {
    // Clear pending payment
    $this->payment->delete();
    $this->verification->delete();

    // Create another existing paid payment with a reference
    Payment::factory()->create([
        'reference_number' => 'EXISTING-REF-001',
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->actingAs($this->customer)
        ->post(route('customer.reservations.payments.store', $this->reservation), [
            'amount' => 1000,
            'payment_method' => PaymentMethod::GCash->value,
            'reference_number' => 'EXISTING-REF-001',
        ]);

    $response->assertSessionHasErrors(['reference_number']);
});

test('customer can resubmit payment details after a rejection', function () {
    // Reject existing payment
    $this->verification->update(['status' => 'rejected', 'rejection_reason' => 'Invalid receipt reference']);
    $this->payment->update(['status' => PaymentStatus::Rejected]);

    $response = $this->actingAs($this->customer)
        ->post(route('customer.reservations.payments.store', $this->reservation), [
            'amount' => 5000,
            'payment_method' => PaymentMethod::GCash->value,
            'reference_number' => 'GCASH-CORRECTED-12345',
        ]);

    $response->assertRedirect(route('customer.reservations.show', $this->reservation));

    expect($this->reservation->payments()->count())->toBe(2);
    $newPayment = $this->reservation->payments()->latest('id')->first();
    expect($newPayment->status)->toBe(PaymentStatus::Pending)
        ->and($newPayment->reference_number)->toBe('GCASH-CORRECTED-12345');
});

test('payment verifications index provides accurate inertia props and summary counts', function () {
    $this->actingAs($this->frontDesk)
        ->get(route('payment-verifications.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/verifications/index')
            ->has('verifications.data')
            ->has('summaryCounts', fn ($counts) => $counts
                ->where('all', 1)
                ->where('pending', 1)
                ->where('verified', 0)
                ->where('rejected', 0)
            )
            ->has('can.verify')
            ->where('can.verify', true)
        );
});

test('filtering by search and payment method updates table and summary counts', function () {
    // Create a second verified verification with cash
    $payment2 = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3000,
        'payment_method' => PaymentMethod::Cash,
        'status' => PaymentStatus::Paid,
    ]);
    PaymentVerification::create([
        'payment_id' => $payment2->id,
        'reservation_id' => $this->reservation->id,
        'status' => 'verified',
        'verified_by_user_id' => $this->frontDesk->id,
        'verified_at' => now(),
    ]);

    // Search by Bank Transfer
    $this->actingAs($this->frontDesk)
        ->get(route('payment-verifications.index', ['payment_method' => PaymentMethod::BankTransfer->value]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('verifications.data', 1)
            ->has('summaryCounts', fn ($counts) => $counts
                ->where('all', 1)
                ->where('pending', 1)
                ->where('verified', 0)
                ->where('rejected', 0)
            )
        );

    // Search by verification ID format VER-0000X
    $formattedId = sprintf('VER-%05d', $this->verification->id);
    $this->actingAs($this->frontDesk)
        ->get(route('payment-verifications.index', ['search' => $formattedId]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('verifications.data', 1)
            ->where('verifications.data.0.id', $this->verification->id)
        );
});

test('unauthorized users cannot approve or reject verifications', function () {
    $this->actingAs($this->customer)
        ->post(route('payment-verifications.approve', $this->verification))
        ->assertForbidden();

    $this->actingAs($this->customer)
        ->post(route('payment-verifications.reject', $this->verification), [
            'rejection_reason' => 'Unauthorized attempt',
        ])
        ->assertForbidden();
});
