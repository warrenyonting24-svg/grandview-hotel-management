<?php

use App\Models\AuditLog;
use App\Models\CashReconciliation;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->finance = User::factory()->create(['role' => UserRole::Finance]);
    $this->manager = User::factory()->create(['role' => UserRole::Manager]);
    $this->frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $this->customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->guest = Guest::factory()->create();
    $this->room = Room::factory()->create(['price_per_night' => 3500.00]);
    $this->reservation = Reservation::factory()->create([
        'guest_id' => $this->guest->id,
        'room_id' => $this->room->id,
        'status' => ReservationStatus::Confirmed,
        'total_amount' => 7000.00,
    ]);
});

// ──────────────────────────────────────────────
// 1. Authorization boundaries for Finance role
// ──────────────────────────────────────────────

test('finance user can view payments ledger', function () {
    $this->actingAs($this->finance)
        ->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/index'));
});

test('finance user can view payment details', function () {
    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3500.00,
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($this->finance)
        ->get(route('payments.show', $payment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/show'));
});

test('finance user can view payment verifications queue', function () {
    $this->actingAs($this->finance)
        ->get(route('payment-verifications.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/verifications/index'));
});

test('finance user can view cash reconciliation register', function () {
    $this->actingAs($this->finance)
        ->get(route('finance.reconciliations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('finance/reconciliations/index'));
});

test('finance user can view financial reports', function () {
    $this->actingAs($this->finance)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('reports/index'));
});

test('finance user CANNOT edit guest personal information', function () {
    $this->actingAs($this->finance)
        ->get(route('guests.edit', $this->guest))
        ->assertForbidden();

    $this->actingAs($this->finance)
        ->patch(route('guests.update', $this->guest), [
            'first_name' => 'TamperedName',
            'last_name' => 'TamperedLast',
            'email' => 'tampered@example.com',
        ])
        ->assertForbidden();
});

test('finance user CANNOT access staff management', function () {
    $this->actingAs($this->finance)
        ->get(route('staff.index'))
        ->assertForbidden();
});

test('finance user CANNOT perform check-in operations', function () {
    $this->actingAs($this->finance)
        ->get(route('checkinout.index'))
        ->assertForbidden();
});

test('unauthorized customer cannot access cash reconciliations or payments ledger', function () {
    $this->actingAs($this->customer)
        ->get(route('finance.reconciliations.index'))
        ->assertForbidden();

    $this->actingAs($this->customer)
        ->get(route('payments.index'))
        ->assertForbidden();
});

// ──────────────────────────────────────────────
// 2. Refund workflow & approval threshold tests
// ──────────────────────────────────────────────

test('finance user can issue standard refund within approval threshold', function () {
    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 5000.00, // <= 10,000 threshold
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->actingAs($this->finance)
        ->post(route('payments.refund', $payment), [
            'reason' => 'Guest cancelled second night with advance notice.',
            'refund_reference' => 'GCASH-REF-998822',
        ]);

    $response->assertRedirect(route('payments.show', $payment));

    $payment->refresh();
    expect($payment->status)->toBe(PaymentStatus::Refunded)
        ->and($payment->reversed_by_user_id)->toBe($this->finance->id)
        ->and($payment->reversal_reason)->toBe('Guest cancelled second night with advance notice.')
        ->and($payment->refund_reference)->toBe('GCASH-REF-998822')
        ->and($payment->reversed_at)->not->toBeNull();

    // Verify audit log
    $log = AuditLog::where('action', 'payment.refunded')
        ->where('auditable_id', $payment->id)
        ->first();

    expect($log)->not->toBeNull()
        ->and($log->user_id)->toBe($this->finance->id)
        ->and($log->new_values['refund_reference'])->toBe('GCASH-REF-998822');
});

test('finance user without high-value permission CANNOT refund payment exceeding threshold', function () {
    $highValuePayment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 15000.00, // > 10,000 threshold
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->actingAs($this->finance)
        ->post(route('payments.refund', $highValuePayment), [
            'reason' => 'Full refund for VIP suite package.',
            'refund_reference' => 'WIRE-REF-112233',
        ]);

    $response->assertSessionHasErrors(['reason']);

    $highValuePayment->refresh();
    expect($highValuePayment->status)->toBe(PaymentStatus::Paid);
});

test('manager with high-value permission CAN refund payment exceeding threshold', function () {
    $highValuePayment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 15000.00, // > 10,000 threshold
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->actingAs($this->manager)
        ->post(route('payments.refund', $highValuePayment), [
            'reason' => 'Approved managerial refund for VIP suite cancellation.',
            'refund_reference' => 'WIRE-AUTH-554433',
        ]);

    $response->assertRedirect(route('payments.show', $highValuePayment));

    $highValuePayment->refresh();
    expect($highValuePayment->status)->toBe(PaymentStatus::Refunded)
        ->and($highValuePayment->reversed_by_user_id)->toBe($this->manager->id);
});

test('duplicate refund attempt on already refunded payment is prevented', function () {
    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3000.00,
        'status' => PaymentStatus::Refunded,
    ]);

    $response = $this->actingAs($this->finance)
        ->post(route('payments.refund', $payment), [
            'reason' => 'Duplicate refund attempt.',
        ]);

    $response->assertSessionHasErrors(['reason']);
});

// ──────────────────────────────────────────────
// 3. Cash Reconciliation & Shift Closing tests
// ──────────────────────────────────────────────

test('finance user can record balanced shift closing reconciliation', function () {
    $today = now()->toDateString();

    // Create paid cash payment for today
    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 4500.00,
        'payment_method' => PaymentMethod::Cash,
        'status' => PaymentStatus::Paid,
        'payment_date' => $today,
    ]);

    $response = $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $today,
            'shift' => 'morning',
            'opening_cash_amount' => 5000.00,
            'actual_cash_amount' => 9500.00, // 5000 opening + 4500 collections = 9500 (balanced)
            'notes' => 'Morning shift drawer closed smoothly.',
        ]);

    $response->assertSessionHasNoErrors();
    $response->assertRedirect();

    $reconciliation = CashReconciliation::whereDate('reconciliation_date', $today)
        ->where('shift', 'morning')
        ->first();

    expect($reconciliation)->not->toBeNull()
        ->and($reconciliation->status)->toBe('balanced')
        ->and((float) $reconciliation->difference_amount)->toBe(0.0)
        ->and($reconciliation->recorded_by_user_id)->toBe($this->finance->id);

    // Verify audit log
    $log = AuditLog::where('action', 'cash.reconciled')
        ->where('auditable_id', $reconciliation->id)
        ->first();

    expect($log)->not->toBeNull()
        ->and($log->user_id)->toBe($this->finance->id);
});

test('recording cash reconciliation with discrepancy requires detailed explanation', function () {
    $today = now()->toDateString();

    $response = $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $today,
            'shift' => 'afternoon',
            'opening_cash_amount' => 5000.00,
            'actual_cash_amount' => 4800.00, // Shortage of 200
            'discrepancy_reason' => '', // Missing reason
        ]);

    $response->assertSessionHasErrors(['discrepancy_reason']);
});

test('recording cash reconciliation with discrepancy and explanation records shortage', function () {
    $today = now()->toDateString();

    $response = $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $today,
            'shift' => 'afternoon',
            'opening_cash_amount' => 5000.00,
            'actual_cash_amount' => 4800.00, // Shortage of 200
            'discrepancy_reason' => 'Petty cash emergency taxi receipt reimbursed from drawer.',
            'notes' => 'Receipt attached in cash drop pouch.',
        ]);

    $response->assertRedirect();

    $reconciliation = CashReconciliation::whereDate('reconciliation_date', $today)
        ->where('shift', 'afternoon')
        ->first();

    expect($reconciliation)->not->toBeNull()
        ->and($reconciliation->status)->toBe('shortage')
        ->and((float) $reconciliation->difference_amount)->toBe(-200.0)
        ->and($reconciliation->discrepancy_reason)->toBe('Petty cash emergency taxi receipt reimbursed from drawer.');
});

test('duplicate cash reconciliation for same date and shift is rejected', function () {
    $today = now()->toDateString();

    CashReconciliation::create([
        'reconciliation_date' => $today,
        'shift' => 'night',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 5000.00,
        'expected_cash_amount' => 2000.00,
        'actual_cash_amount' => 7000.00,
        'difference_amount' => 0.00,
        'status' => 'balanced',
        'closed_at' => now(),
    ]);

    $response = $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $today,
            'shift' => 'night',
            'opening_cash_amount' => 5000.00,
            'actual_cash_amount' => 7000.00,
        ]);

    $response->assertSessionHasErrors(['shift']);
});

test('supervisor can review and sign off on a discrepancy reconciliation', function () {
    $today = now()->toDateString();

    $reconciliation = CashReconciliation::create([
        'reconciliation_date' => $today,
        'shift' => 'daily',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 5000.00,
        'expected_cash_amount' => 0.00,
        'actual_cash_amount' => 4850.00,
        'difference_amount' => -150.00,
        'status' => 'shortage',
        'discrepancy_reason' => 'Coin dispenser jam adjustment.',
        'closed_at' => now(),
    ]);

    $response = $this->actingAs($this->manager)
        ->post(route('finance.reconciliations.review', $reconciliation), [
            'notes' => 'Verified with cashier coin dispenser log. Approved.',
        ]);

    $response->assertRedirect();

    $reconciliation->refresh();
    expect($reconciliation->status)->toBe('reviewed')
        ->and($reconciliation->verified_by_user_id)->toBe($this->manager->id)
        ->and($reconciliation->reviewed_at)->not->toBeNull();
});

// ──────────────────────────────────────────────
// 4. Financial exports & integrity tests
// ──────────────────────────────────────────────

test('authorized staff can export payments ledger as CSV', function () {
    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 2500.00,
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->actingAs($this->finance)
        ->get(route('payments.export'));

    $response->assertOk();
    $this->assertStringContainsString('text/csv', (string) $response->headers->get('Content-Type'));
});

test('authorized staff can export cash reconciliations as CSV', function () {
    CashReconciliation::create([
        'reconciliation_date' => now()->toDateString(),
        'shift' => 'daily',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 5000.00,
        'expected_cash_amount' => 3000.00,
        'actual_cash_amount' => 8000.00,
        'difference_amount' => 0.00,
        'status' => 'balanced',
        'closed_at' => now(),
    ]);

    $response = $this->actingAs($this->finance)
        ->get(route('finance.reconciliations.export'));

    $response->assertOk();
    $this->assertStringContainsString('text/csv', (string) $response->headers->get('Content-Type'));
});
