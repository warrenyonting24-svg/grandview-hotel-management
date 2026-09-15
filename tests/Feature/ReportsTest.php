<?php

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// 1. Role Access & 403
// ──────────────────────────────────────────────

test('unauthenticated users are redirected to login', function () {
    $this->get(route('reports.index'))->assertRedirect(route('login'));
});

test('super admin can access reports', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('canViewFinancials', true)
            ->where('userRole', UserRole::SuperAdmin->value));
});

test('admin can access reports', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('canViewFinancials', true)
            ->where('userRole', UserRole::Admin->value));
});

test('customer cannot access reports', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $this->get(route('reports.index'))->assertForbidden();
});

test('admin can access financial reports', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('canViewFinancials', true)
            ->where('userRole', UserRole::Admin->value));
});

test('housekeeping receives 403 on reports', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));

    $this->get(route('reports.index'))->assertForbidden();
});

test('maintenance receives 403 on reports', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));

    $this->get(route('reports.index'))->assertForbidden();
});

test('financial data is not exposed to customer', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $res = Reservation::factory()->create();
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 5000,
        'status' => PaymentStatus::Paid,
        'payment_date' => now()->toDateString(),
    ]);

    $this->get(route('reports.index'))->assertForbidden();
});

// ──────────────────────────────────────────────
// 2. Date Filtering & Validation
// ──────────────────────────────────────────────

test('invalid date range validation fails when from date is after to date', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('reports.index', [
        'from_date' => '2026-10-15',
        'to_date' => '2026-10-10',
    ]))->assertSessionHasErrors('to_date');
});

test('date filtering works accurately for reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    Reservation::query()->delete();

    // In September 2026
    $resInSept = Reservation::factory()->create([
        'check_in_date' => '2026-09-10',
        'check_out_date' => '2026-09-15',
        'status' => ReservationStatus::Confirmed,
    ]);

    // In October 2026 (outside range)
    Reservation::factory()->create([
        'check_in_date' => '2026-10-01',
        'check_out_date' => '2026-10-05',
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->get(route('reports.index', [
        'from_date' => '2026-09-01',
        'to_date' => '2026-09-30',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservationSummary.total', 1)
            ->where('reservationSummary.confirmed', 1)
            ->has('recentReservations', 1)
            ->where('recentReservations.0.id', $resInSept->id));
});

// ──────────────────────────────────────────────
// 3. Reservation Summaries
// ──────────────────────────────────────────────

test('reservation summary counts reflect actual statuses in date range', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Reservation::query()->delete();

    $range = ['from_date' => '2026-09-01', 'to_date' => '2026-09-30'];

    Reservation::factory()->create([
        'check_in_date' => '2026-09-05',
        'check_out_date' => '2026-09-08',
        'status' => ReservationStatus::Confirmed,
    ]);
    Reservation::factory()->create([
        'check_in_date' => '2026-09-07',
        'check_out_date' => '2026-09-10',
        'status' => ReservationStatus::Pending,
    ]);
    Reservation::factory()->create([
        'check_in_date' => '2026-09-12',
        'check_out_date' => '2026-09-15',
        'status' => ReservationStatus::CheckedIn,
    ]);
    Reservation::factory()->create([
        'check_in_date' => '2026-09-18',
        'check_out_date' => '2026-09-20',
        'status' => ReservationStatus::CheckedOut,
    ]);
    Reservation::factory()->create([
        'check_in_date' => '2026-09-22',
        'check_out_date' => '2026-09-25',
        'status' => ReservationStatus::Cancelled,
    ]);

    $this->get(route('reports.index', $range))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservationSummary.total', 5)
            ->where('reservationSummary.confirmed', 1)
            ->where('reservationSummary.pending', 1)
            ->where('reservationSummary.checked_in', 1)
            ->where('reservationSummary.checked_out', 1)
            ->where('reservationSummary.cancelled', 1));
});

// ──────────────────────────────────────────────
// 4. Room Summaries
// ──────────────────────────────────────────────

test('occupancy and room summary reflects real room statuses', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    Room::query()->delete();

    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Maintenance, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => false]); // Inactive room

    $this->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('roomSummary.total', 5)
            ->where('roomSummary.total_active', 4)
            ->where('roomSummary.available', 2)
            ->where('roomSummary.occupied', 1)
            ->where('roomSummary.maintenance', 1)
            ->where('roomSummary.inactive', 1));
});

// ──────────────────────────────────────────────
// 5. Financial Summaries & Net Revenue
// ──────────────────────────────────────────────

test('payment totals, status handling, and net revenue calculate correctly', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Payment::query()->delete();

    $res = Reservation::factory()->create();
    $range = ['from_date' => '2026-09-01', 'to_date' => '2026-09-30'];

    // Paid payment in range: 5000
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 5000.00,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-09-10',
    ]);
    // Another Paid payment in range: 2500
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 2500.00,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-09-15',
    ]);
    // Refunded payment in range: 1000
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 1000.00,
        'status' => PaymentStatus::Refunded,
        'payment_date' => '2026-09-20',
    ]);
    // Voided payment in range: 500
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 500.00,
        'status' => PaymentStatus::Voided,
        'payment_date' => '2026-09-22',
    ]);
    // Payment outside range: should be excluded
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 3000.00,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-10-05',
    ]);

    // Expected:
    // Total Payments count = 4
    // Gross Total Amount = 5000 + 2500 + 1000 + 500 = 9000.00
    // Paid Amount = 7500.00
    // Refunded Amount = 1000.00
    // Voided Amount = 500.00
    // Net Revenue = 7500.00 - 1000.00 = 6500.00

    $this->get(route('reports.index', $range))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('financialSummary.total_payments', 4)
            ->where('financialSummary.total_amount', fn ($val) => (float) $val === 9000.0)
            ->where('financialSummary.paid_amount', fn ($val) => (float) $val === 7500.0)
            ->where('financialSummary.refunded_amount', fn ($val) => (float) $val === 1000.0)
            ->where('financialSummary.voided_amount', fn ($val) => (float) $val === 500.0)
            ->where('financialSummary.net_revenue', fn ($val) => (float) $val === 6500.0)
            ->has('recentPayments', 4));
});
