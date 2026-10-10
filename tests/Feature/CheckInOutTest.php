<?php

use App\Models\Guest;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// Role access
// ──────────────────────────────────────────────

test('super admin can access check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('checkinout.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('check-in-out/index')
            ->where('canManage', true));
});

test('admin can access check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('checkinout.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('check-in-out/index')
            ->where('canManage', true));
});

test('customer cannot access check-in/out operations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $this->get(route('checkinout.index'))->assertForbidden();

    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkout', $reservation))->assertForbidden();
});

test('housekeeping gets 403 on check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));

    $this->get(route('checkinout.index'))->assertForbidden();

    $reservation = Reservation::factory()->create();
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkout', $reservation))->assertForbidden();
});

test('maintenance gets 403 on check-in/out page', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));

    $this->get(route('checkinout.index'))->assertForbidden();

    $reservation = Reservation::factory()->create();
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkout', $reservation))->assertForbidden();
});

// ──────────────────────────────────────────────
// Check-in
// ──────────────────────────────────────────────

test('confirmed reservation can be checked in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))->assertRedirect();
});

test('pending reservation cannot be checked in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Pending,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Pending);
});

test('check-in changes reservation status to checked in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation));

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
    expect($reservation->fresh()->checked_in_at)->not->toBeNull();
});

test('check-in changes room status to occupied', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation));

    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
});

test('duplicate check-in is blocked', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

test('cancelled reservation cannot be checked in', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Cancelled]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

test('inactive room cannot be checked into', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => false]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

test('occupied room cannot be checked into', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->patch(route('checkinout.checkin', $reservation))
        ->assertSessionHasErrors(['reservation']);
});

// ──────────────────────────────────────────────
// Check-out & Payment Settlement (Step 2)
// ──────────────────────────────────────────────

test('checkout with zero balance succeeds', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 1500,
    ]);
    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 1500,
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation));
    $response->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut);
    expect($reservation->fresh()->checked_out_at)->not->toBeNull();
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

test('checkout with outstanding balance requires settlement or authorized override', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 2000,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation));
    $response->assertSessionHasErrors(['payment_amount']);

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
    expect(Payment::where('reservation_id', $reservation->id)->count())->toBe(0);
});

test('full balance payment and checkout succeeds atomically', function () {
    $staff = User::factory()->create(['role' => UserRole::Admin, 'name' => 'Reception Staff']);
    $this->actingAs($staff);
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 3500,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 3500,
        'payment_method' => 'cash',
        'reference_number' => 'CASH-001',
    ]);

    $response->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut);
    expect($reservation->fresh()->checked_out_at)->not->toBeNull();
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);

    $payment = Payment::where('reservation_id', $reservation->id)->first();
    expect($payment)->not->toBeNull();
    expect((float) $payment->amount)->toBe(3500.0);
    expect($payment->payment_method)->toBe(PaymentMethod::Cash);
    expect($payment->status)->toBe(PaymentStatus::Paid);
    expect($payment->notes)->toContain('Reception Staff');
});

test('payment amount cannot exceed outstanding balance', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 2000,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 2500,
        'payment_method' => 'card',
    ]);

    $response->assertSessionHasErrors(['payment_amount']);
    expect(Payment::where('reservation_id', $reservation->id)->count())->toBe(0);
    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
});

test('payment method is validated', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 1500,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 1500,
        'payment_method' => 'invalid_crypto_method',
    ]);

    $response->assertSessionHasErrors(['payment_method']);
    expect(Payment::where('reservation_id', $reservation->id)->count())->toBe(0);
});

test('payment is recorded correctly', function () {
    $staff = User::factory()->create(['role' => UserRole::SuperAdmin, 'name' => 'General Manager', 'email' => 'gm@grandview.com']);
    $this->actingAs($staff);
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 4500,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 4500,
        'payment_method' => 'card',
        'reference_number' => 'AUTH-778899',
        'notes' => 'Visa ending in 4242',
    ]);

    $response->assertRedirect();

    $payment = Payment::where('reservation_id', $reservation->id)->first();
    expect($payment)->not->toBeNull();
    expect((float) $payment->amount)->toBe(4500.0);
    expect($payment->payment_method)->toBe(PaymentMethod::Card);
    expect($payment->reference_number)->toBe('AUTH-778899');
    expect($payment->notes)->toContain('Visa ending in 4242');
    expect($payment->notes)->toContain('General Manager');
    expect($payment->notes)->toContain('gm@grandview.com');
});

test('reservation becomes CheckedOut after successful checkout', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 1000,
    ]);

    $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 1000,
        'payment_method' => 'cash',
    ]);

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut);
    expect($reservation->fresh()->checked_out_at)->not->toBeNull();
});

test('room becomes Cleaning after checkout', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 1200,
    ]);

    $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 1200,
        'payment_method' => 'cash',
    ]);

    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

test('check-out preserves maintenance room status', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Maintenance, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 1000,
    ]);

    $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 1000,
        'payment_method' => 'cash',
    ])->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut)
        ->and($room->fresh()->status)->toBe(RoomStatus::Maintenance);
});

test('failed checkout payment transaction does not leave partial database changes', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 2000,
    ]);

    Payment::saving(function () {
        throw new RuntimeException('Simulated payment gateway crash');
    });

    try {
        $this->patch(route('checkinout.checkout', $reservation), [
            'payment_amount' => 2000,
            'payment_method' => 'cash',
        ]);
    } catch (RuntimeException $e) {
        // Handled exception
    }

    expect(Payment::where('reservation_id', $reservation->id)->count())->toBe(0);
    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
});

test('duplicate submission does not create duplicate payment', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Cleaning, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedOut,
        'total_amount' => 2000,
    ]);
    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 2000,
        'status' => PaymentStatus::Paid,
    ]);

    $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 2000,
        'payment_method' => 'cash',
    ])->assertSessionHasErrors(['reservation']);

    expect(Payment::where('reservation_id', $reservation->id)->count())->toBe(1);
});

test('check-out with authorized override succeeds with remaining balance for super admin', function () {
    $staff = User::factory()->create(['role' => UserRole::SuperAdmin, 'name' => 'Manager Warren']);
    $this->actingAs($staff);
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 5000,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 2000,
        'payment_method' => 'bank_transfer',
        'override_unsettled_balance' => true,
        'override_reason' => 'Corporate account direct invoice agreement',
    ]);

    $response->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut);
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
    expect($reservation->fresh()->notes)->toContain('Manager Override Checkout');
    expect($reservation->fresh()->notes)->toContain('Corporate account direct invoice agreement');
    expect($reservation->fresh()->notes)->toContain('Manager Warren');

    $payment = Payment::where('reservation_id', $reservation->id)->first();
    expect($payment)->not->toBeNull();
    expect((float) $payment->amount)->toBe(2000.0);
    expect($payment->payment_method)->toBe(PaymentMethod::BankTransfer);
});

test('admin receptionist cannot check out with unsettled balance even with override checkbox', function () {
    $receptionist = User::factory()->create(['role' => UserRole::Admin, 'name' => 'Front Desk Receptionist']);
    $this->actingAs($receptionist);
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 5000,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 2000,
        'payment_method' => 'cash',
        'override_unsettled_balance' => true,
        'override_reason' => 'Guest promised to pay later',
    ]);

    $response->assertSessionHasErrors(['override_unsettled_balance']);
    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
    expect(Payment::where('reservation_id', $reservation->id)->count())->toBe(0);
});

test('authorized override requires an override reason', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 3000,
    ]);

    $response = $this->patch(route('checkinout.checkout', $reservation), [
        'override_unsettled_balance' => true,
        'override_reason' => '',
    ]);

    $response->assertSessionHasErrors(['override_reason']);
    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);
});

test('checked-out reservations remain history and allow a new stay on checkout date', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $oldReservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => '2026-09-10',
        'check_out_date' => '2026-09-13',
        'total_amount' => 1200,
    ]);

    $this->patch(route('checkinout.checkout', $oldReservation), [
        'payment_amount' => 1200,
        'payment_method' => 'cash',
    ])->assertRedirect();

    $guest = Guest::factory()->create(['is_active' => true]);
    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-13',
        'check_out_date' => '2026-09-15',
        'adults' => 1,
    ])->assertRedirect();

    expect($oldReservation->fresh()->status)->toBe(ReservationStatus::CheckedOut)
        ->and(Reservation::where('room_id', $room->id)->count())->toBe(2)
        ->and($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

// ──────────────────────────────────────────────
// Search & lists
// ──────────────────────────────────────────────

test('search filters arrivals by guest name', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $today = Carbon::today()->toDateString();

    $guest1 = Guest::factory()->create(['first_name' => 'Alice', 'last_name' => 'Arrivals']);
    $guest2 = Guest::factory()->create(['first_name' => 'Bob', 'last_name' => 'Other']);

    Reservation::factory()->create([
        'guest_id' => $guest1->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);
    Reservation::factory()->create([
        'guest_id' => $guest2->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);

    $this->get(route('checkinout.index', ['search' => 'Alice']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('arrivals', 1)
            ->where('arrivals.0.guest.first_name', 'Alice'));
});

test("today's arrivals are displayed", function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $today = Carbon::today()->toDateString();
    $tomorrow = Carbon::tomorrow()->toDateString();

    $arrival = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);
    // Tomorrow — should not appear
    Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $tomorrow,
    ]);

    $this->get(route('checkinout.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('arrivals', 1)
            ->where('arrivals.0.id', $arrival->id));
});

test("today's departures are displayed", function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $today = Carbon::today()->toDateString();
    $tomorrow = Carbon::tomorrow()->toDateString();

    $departure = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_out_date' => $today,
    ]);
    // Tomorrow — should not appear
    Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_out_date' => $tomorrow,
    ]);

    $this->get(route('checkinout.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('departures', 1)
            ->where('departures.0.id', $departure->id));
});
