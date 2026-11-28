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

test('guests are redirected to the login page', function () {
    $this->get(route('dashboard'))->assertRedirect(route('login'));
});

test('administrator can access administrative dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('userRole', UserRole::Administrator->value)
            ->has('stats')
            ->has('recentReservations')
            ->has('upcomingCheckIns')
            ->has('upcomingCheckOuts'));
});

test('reservation staff can access administrative dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::ReservationStaff]));

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('userRole', UserRole::ReservationStaff->value)
            ->has('stats'));
});

test('customer accessing dashboard is redirected to customer account portal', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($customer)
        ->get(route('dashboard'))
        ->assertRedirect(route('customer.dashboard'));
});

test('active rooms and available room counts are accurate on dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    Room::query()->delete();

    Room::factory()->count(4)->create(['status' => RoomStatus::Available, 'is_active' => true]);
    Room::factory()->count(2)->create(['status' => RoomStatus::Maintenance, 'is_active' => true]);
    Room::factory()->count(1)->create(['status' => RoomStatus::Available, 'is_active' => false]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.total_rooms', 6)
            ->where('stats.available_rooms', 4)
            ->where('stats.maintenance_rooms', 2));
});

test('upcoming check-ins, check-outs, and reservation counts are accurate on dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    Reservation::query()->delete();

    $today = now()->toDateString();
    $tomorrow = now()->addDay()->toDateString();

    $arrivalToday = Reservation::factory()->create([
        'check_in_date' => $today,
        'check_out_date' => $tomorrow,
        'status' => ReservationStatus::Confirmed,
    ]);
    Reservation::factory()->create([
        'check_in_date' => $today,
        'check_out_date' => $tomorrow,
        'status' => ReservationStatus::Pending,
    ]);
    Reservation::factory()->create([
        'check_in_date' => $today,
        'check_out_date' => $tomorrow,
        'status' => ReservationStatus::Cancelled,
    ]);
    $departureToday = Reservation::factory()->create([
        'check_in_date' => now()->subDays(2)->toDateString(),
        'check_out_date' => $today,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.total_reservations', 4)
            ->where('stats.pending_reservations', 1)
            ->where('stats.confirmed_reservations', 2)
            ->where('stats.cancelled_reservations', 1)
            ->has('upcomingCheckIns', 1)
            ->where('upcomingCheckIns.0.id', $arrivalToday->id)
            ->has('upcomingCheckOuts', 2)
            ->where('upcomingCheckOuts.0.id', $departureToday->id));
});

test('booked and collected revenue totals are accurate on dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    Payment::query()->delete();

    $today = now()->toDateString();
    $res = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'total_amount' => 5000.00,
    ]);

    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 1250.50,
        'payment_date' => $today,
        'status' => PaymentStatus::Paid,
    ]);
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 2000.00,
        'payment_date' => $today,
        'status' => PaymentStatus::Paid,
    ]);
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 500.00,
        'payment_date' => $today,
        'status' => PaymentStatus::Refunded,
    ]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.booked_revenue', 5000)
            ->where('stats.collected_revenue', 3250.5));
});
