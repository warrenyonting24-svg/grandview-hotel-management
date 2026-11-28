<?php

use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;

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
});

test('audit logs page is accessible to admin', function () {
    AuditLog::record([
        'user_id' => $this->admin->id,
        'action' => 'user.login',
        'description' => 'Admin logged in',
    ]);

    $this->actingAs($this->admin)
        ->get(route('audit-logs.index'))
        ->assertOk();
});

test('customers cannot access audit logs', function () {
    $this->actingAs($this->customer)
        ->get(route('audit-logs.index'))
        ->assertForbidden();
});

test('audit logs filter by action and user', function () {
    AuditLog::record([
        'user_id' => $this->admin->id,
        'action' => 'booking.created',
        'description' => 'Test booking created',
    ]);

    AuditLog::record([
        'user_id' => $this->frontDesk->id,
        'action' => 'profile.updated',
        'description' => 'Front desk updated profile',
    ]);

    $response = $this->actingAs($this->admin)
        ->get(route('audit-logs.index', ['action' => 'booking.created']))
        ->assertOk();

    $response->assertInertia(fn ($page) => $page
        ->component('audit-logs/index')
        ->has('logs.data', 1)
        ->where('logs.data.0.action', 'booking.created')
    );
});

test('audit logs page enriches events with human readable presentation fields and filters by category', function () {
    AuditLog::record([
        'user_id' => $this->frontDesk->id,
        'action' => 'payment.verified',
        'auditable_type' => 'App\Models\PaymentVerification',
        'auditable_id' => 99,
        'description' => 'Verified payment PAY-000099 for reservation RES-00004',
        'old_values' => ['status' => 'pending'],
        'new_values' => ['status' => 'verified', 'password' => 'secret123'],
        'metadata' => ['amount' => 4500, 'payment_method' => 'card'],
    ]);

    AuditLog::record([
        'user_id' => $this->admin->id,
        'action' => 'staff.updated',
        'auditable_type' => 'App\Models\User',
        'auditable_id' => $this->frontDesk->id,
        'description' => 'User Front Desk Staff updated by Admin',
        'old_values' => ['role' => 'front_desk'],
        'new_values' => ['role' => 'manager'],
    ]);

    // Test category filtering for payments
    $response = $this->actingAs($this->admin)
        ->get(route('audit-logs.index', ['category' => 'payments']))
        ->assertOk();

    $response->assertInertia(fn ($page) => $page
        ->component('audit-logs/index')
        ->has('logs.data', 1)
        ->where('logs.data.0.action', 'payment.verified')
        ->where('logs.data.0.human_action', 'Payment Verified')
        ->where('logs.data.0.result', 'success')
        ->where('logs.data.0.affected_record.label', 'Payment: PAY-000099')
        ->has('logs.data.0.formatted_changes', 1) // password must be excluded/redacted!
        ->where('logs.data.0.formatted_changes.0.field', 'status')
        ->where('logs.data.0.formatted_changes.0.old', 'Pending')
        ->where('logs.data.0.formatted_changes.0.new', 'Verified')
        ->where('logs.data.0.formatted_metadata.0.value', '₱4,500.00')
    );
});

test('verifications report page is accessible to admin and calculates totals', function () {
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
    ]);

    $payment = Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 7500,
        'status' => PaymentStatus::Paid,
    ]);

    PaymentVerification::create([
        'payment_id' => $payment->id,
        'reservation_id' => $reservation->id,
        'status' => 'verified',
        'verified_by_user_id' => $this->frontDesk->id,
        'verified_at' => now(),
    ]);

    $response = $this->actingAs($this->admin)
        ->get(route('reports.verifications'))
        ->assertOk();

    $response->assertInertia(fn ($page) => $page
        ->component('reports/verifications')
        ->where('totals.total_count', 1)
        ->where('totals.total_amount', 7500)
        ->where('totals.verified_count', 1)
    );
});

test('verifications report excel export generates valid xlsx file', function () {
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'reservation_number' => 'RES-TEST-99',
    ]);

    $payment = Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 8800,
        'payment_method' => PaymentMethod::GCash,
        'reference_number' => 'GCASH-987654',
        'status' => PaymentStatus::Paid,
    ]);

    PaymentVerification::create([
        'payment_id' => $payment->id,
        'reservation_id' => $reservation->id,
        'status' => 'verified',
        'verified_by_user_id' => $this->frontDesk->id,
        'verified_at' => now(),
    ]);

    $response = $this->actingAs($this->admin)
        ->get(route('reports.verifications.export'));

    $response->assertOk();
    $response->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    $this->assertStringContainsString('attachment; filename="grandview-payment-verifications-', $response->headers->get('Content-Disposition'));

    // Check that the returned binary is a valid ZIP archive starting with PK
    $content = $response->getContent();
    expect(substr($content, 0, 2))->toBe('PK');
});

test('customers cannot export verifications report', function () {
    $this->actingAs($this->customer)
        ->get(route('reports.verifications.export'))
        ->assertForbidden();
});
