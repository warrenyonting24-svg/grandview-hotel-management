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

test('unauthenticated users are redirected to login', function () {
    $this->get(route('reports.index'))->assertRedirect(route('login'));
});

test('administrator can access reports with financial data', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('canViewFinancials', true)
            ->where('userRole', UserRole::Administrator->value));
});

test('reservation staff can view operational reports without financial data', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::ReservationStaff]));

    $this->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('canViewFinancials', false));
});

test('customer cannot access reports', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $this->get(route('reports.index'))->assertForbidden();
});

test('invalid date range validation fails when from date is after to date', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->get(route('reports.index', [
        'from_date' => '2026-10-15',
        'to_date' => '2026-10-10',
    ]))->assertSessionHasErrors('to_date');
});

test('date filtering works accurately for reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    Reservation::query()->delete();

    $resInSept = Reservation::factory()->create([
        'check_in_date' => '2026-09-10',
        'check_out_date' => '2026-09-15',
        'status' => ReservationStatus::Confirmed,
    ]);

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

test('reservation summary counts reflect actual statuses in date range', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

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
        'check_in_date' => '2026-09-18',
        'check_out_date' => '2026-09-20',
        'status' => ReservationStatus::Completed,
    ]);
    Reservation::factory()->create([
        'check_in_date' => '2026-09-22',
        'check_out_date' => '2026-09-25',
        'status' => ReservationStatus::Cancelled,
    ]);

    $this->get(route('reports.index', $range))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservationSummary.total', 4)
            ->where('reservationSummary.confirmed', 1)
            ->where('reservationSummary.pending', 1)
            ->where('reservationSummary.completed', 1)
            ->where('reservationSummary.cancelled', 1));
});

test('room summary reflects real room statuses', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    Room::query()->delete();

    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Maintenance, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => false]);

    $this->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('roomSummary.total', 4)
            ->where('roomSummary.total_active', 3)
            ->where('roomSummary.available', 2)
            ->where('roomSummary.maintenance', 1)
            ->where('roomSummary.inactive', 1));
});

test('payment totals, status handling, and net revenue calculate correctly', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    Payment::query()->delete();

    $res = Reservation::factory()->create();
    $range = ['from_date' => '2026-09-01', 'to_date' => '2026-09-30'];

    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 5000.00,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-09-10',
    ]);
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 2500.00,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-09-15',
    ]);
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 1000.00,
        'status' => PaymentStatus::Refunded,
        'payment_date' => '2026-09-20',
    ]);
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 500.00,
        'status' => PaymentStatus::Rejected,
        'payment_date' => '2026-09-22',
    ]);
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 3000.00,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-10-05',
    ]);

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
