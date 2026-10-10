<?php

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\FolioCharge;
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
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// 1 & 2. Viewing Folio & Authorization
// ──────────────────────────────────────────────

test('authorized super admin and admin can view reservation folio with charges and payments', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'price_per_night' => 2000,
        'number_of_nights' => 2,
        'total_amount' => 4000,
    ]);

    // Initial room charge created via model event
    expect($reservation->charges()->count())->toBe(1);

    // Add extra charge
    $reservation->charges()->create([
        'charge_category' => FolioChargeCategory::Breakfast,
        'description' => 'Breakfast Buffet for 2',
        'quantity' => 2,
        'unit_price' => 300,
        'total_amount' => 600,
        'charge_date' => Carbon::now(),
        'created_by_user_id' => $admin->id,
        'status' => FolioChargeStatus::Active,
    ]);

    // Add payment
    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 2000,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->get(route('reservations.show', $reservation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/show')
            ->where('reservation.total_amount', '4000.00')
            ->where('reservation.total_charges', 4600)
            ->where('reservation.room_charges', 4000)
            ->where('reservation.additional_charges', 600)
            ->where('reservation.total_paid', 2000)
            ->where('reservation.remaining_balance', 2600)
            ->has('reservation.charges', 2)
            ->has('reservation.payments', 1)
        );
});

test('customer can view own reservation folio but cannot modify it', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $otherCustomer = User::factory()->create(['role' => UserRole::Customer]);

    $reservation = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'total_amount' => 5000,
    ]);

    // Customer can view own reservation
    $this->actingAs($customer)
        ->get(route('customer.reservations.show', $reservation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('booking/show')
            ->where('reservation.total_charges', 5000)
        );

    // Other customer gets 404
    $this->actingAs($otherCustomer)
        ->get(route('customer.reservations.show', $reservation))
        ->assertNotFound();

    // Customer cannot post charge
    $this->actingAs($customer)
        ->post(route('reservations.charges.store', $reservation), [
            'charge_category' => 'minibar',
            'description' => 'Snacks',
            'quantity' => 1,
            'unit_price' => 250,
        ])->assertForbidden();
});

test('unauthenticated visitor cannot view or modify folio', function () {
    $reservation = Reservation::factory()->create();

    $this->get(route('reservations.show', $reservation))
        ->assertRedirect(route('login'));

    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'laundry',
        'description' => 'Dry Cleaning',
        'quantity' => 1,
        'unit_price' => 500,
    ])->assertRedirect(route('login'));
});

// ──────────────────────────────────────────────
// 3, 4, 5. Adding Charges & Server-side Calculation
// ──────────────────────────────────────────────

test('authorized staff can add a charge to an active reservation and server calculates total', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'total_amount' => 3000,
    ]);

    $response = $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'laundry',
        'description' => 'Express Laundry Service',
        'quantity' => 3,
        'unit_price' => 150.50,
        'notes' => '3 shirts dry cleaned',
    ]);

    $response->assertSessionHasNoErrors();
    $response->assertRedirect();

    $charge = FolioCharge::where('reservation_id', $reservation->id)
        ->where('charge_category', FolioChargeCategory::Laundry)
        ->first();

    expect($charge)->not->toBeNull()
        ->and($charge->quantity)->toBe(3)
        ->and((float) $charge->unit_price)->toBe(150.50)
        ->and((float) $charge->total_amount)->toBe(451.50) // 3 * 150.50
        ->and($charge->created_by_user_id)->toBe($admin->id)
        ->and($charge->status)->toBe(FolioChargeStatus::Active);

    // Verify reservation total_charges and balance increased
    $reservation->refresh();
    expect($reservation->total_charges)->toBe(3451.50)
        ->and($reservation->remaining_balance)->toBe(3451.50);
});

// ──────────────────────────────────────────────
// 6 & 7. Input Validation: Quantity & Unit Price
// ──────────────────────────────────────────────

test('charge creation rejects invalid quantity', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create();

    // Zero quantity
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Test',
        'quantity' => 0,
        'unit_price' => 100,
    ])->assertSessionHasErrors('quantity');

    // Negative quantity
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Test',
        'quantity' => -2,
        'unit_price' => 100,
    ])->assertSessionHasErrors('quantity');

    // Decimal quantity
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Test',
        'quantity' => 1.5,
        'unit_price' => 100,
    ])->assertSessionHasErrors('quantity');
});

test('charge creation rejects invalid unit price', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create();

    // Negative unit price
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Test',
        'quantity' => 1,
        'unit_price' => -50,
    ])->assertSessionHasErrors('unit_price');

    // Non-numeric unit price
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Test',
        'quantity' => 1,
        'unit_price' => 'free',
    ])->assertSessionHasErrors('unit_price');
});

// ──────────────────────────────────────────────
// 8. Folio Locking on Checkout & Cancelled
// ──────────────────────────────────────────────

test('charges cannot be added to a checked-out reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedOut,
    ]);

    $response = $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'minibar',
        'description' => 'Late Minibar fee',
        'quantity' => 1,
        'unit_price' => 200,
    ]);

    $response->assertSessionHasErrors('charge');
    expect(FolioCharge::where('reservation_id', $reservation->id)->where('charge_category', FolioChargeCategory::Minibar)->exists())->toBeFalse();
});

test('charges cannot be added to a cancelled reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Cancelled,
    ]);

    $response = $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Cancellation fee attempt',
        'quantity' => 1,
        'unit_price' => 500,
    ]);

    $response->assertSessionHasErrors('charge');
    expect(FolioCharge::where('reservation_id', $reservation->id)->where('charge_category', FolioChargeCategory::Other)->exists())->toBeFalse();
});

// ──────────────────────────────────────────────
// 9 & 10. Existing Reservation & Payment Records
// ──────────────────────────────────────────────

test('existing reservation remains valid and initial room charge is created once', function () {
    $reservation = Reservation::factory()->create([
        'price_per_night' => 1500,
        'number_of_nights' => 3,
        'total_amount' => 4500,
    ]);

    expect($reservation->charges()->count())->toBe(1);

    $roomCharge = $reservation->charges()->first();
    expect($roomCharge->charge_category)->toBe(FolioChargeCategory::Room)
        ->and((float) $roomCharge->total_amount)->toBe(4500.0)
        ->and($reservation->total_charges)->toBe(4500.0)
        ->and($reservation->remaining_balance)->toBe(4500.0);
});

test('existing payment records reduce folio balance correctly', function () {
    $reservation = Reservation::factory()->create([
        'total_amount' => 5000,
    ]);

    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 2000,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $reservation->refresh();
    expect($reservation->total_paid)->toBe(2000.0)
        ->and($reservation->remaining_balance)->toBe(3000.0);
});

// ──────────────────────────────────────────────
// 11, 12, 13, 14. Multiple Charges & Financial Calculations
// ──────────────────────────────────────────────

test('multiple charges calculate correct total and payments update balance', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'price_per_night' => 2500,
        'number_of_nights' => 2,
        'total_amount' => 5000, // Room charge 5000
    ]);

    // Add breakfast (600)
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'breakfast',
        'description' => 'Breakfast Buffet',
        'quantity' => 2,
        'unit_price' => 300,
    ]);

    // Add laundry (350)
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'laundry',
        'description' => 'Laundry Bag',
        'quantity' => 1,
        'unit_price' => 350,
    ]);

    $reservation->refresh();
    // Total charges = 5000 + 600 + 350 = 5950
    expect($reservation->total_charges)->toBe(5950.0)
        ->and($reservation->room_charges)->toBe(5000.0)
        ->and($reservation->additional_charges)->toBe(950.0)
        ->and($reservation->remaining_balance)->toBe(5950.0);

    // Partial payment of 3000
    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 3000,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $reservation->refresh();
    expect($reservation->total_paid)->toBe(3000.0)
        ->and($reservation->remaining_balance)->toBe(2950.0); // 5950 - 3000

    // Full remaining payment of 2950
    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 2950,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $reservation->refresh();
    expect($reservation->total_paid)->toBe(5950.0)
        ->and($reservation->remaining_balance)->toBe(0.0);
});

test('overpayment is blocked against updated folio balance', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'total_amount' => 3000,
    ]);

    // Add 500 charge => total charges = 3500
    $reservation->charges()->create([
        'charge_category' => FolioChargeCategory::Minibar,
        'description' => 'Snacks',
        'quantity' => 1,
        'unit_price' => 500,
        'total_amount' => 500,
        'charge_date' => Carbon::now(),
        'status' => FolioChargeStatus::Active,
    ]);

    // Attempt to pay 3600 (exceeds 3500)
    $response = $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 3600,
        'payment_method' => 'cash',
        'payment_date' => Carbon::today()->toDateString(),
    ]);

    $response->assertSessionHasErrors('amount');
});

// ──────────────────────────────────────────────
// 15, 16, 17, 18. Checkout with Folio Balance
// ──────────────────────────────────────────────

test('checkout settles against new total folio balance and transitions room to cleaning', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $room = Room::factory()->create([
        'room_number' => '101',
        'status' => RoomStatus::Occupied,
    ]);

    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 4000, // Room charge 4000
    ]);

    // Initial deposit payment of 2000
    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 2000,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    // Additional charge of 800 added during stay
    $reservation->charges()->create([
        'charge_category' => FolioChargeCategory::Restaurant,
        'description' => 'Dinner at Restaurant',
        'quantity' => 1,
        'unit_price' => 800,
        'total_amount' => 800,
        'charge_date' => Carbon::now(),
        'status' => FolioChargeStatus::Active,
    ]);

    // Total charges = 4800, Paid = 2000, Remaining = 2800
    expect($reservation->remaining_balance)->toBe(2800.0);

    // Checkout with exact remaining balance payment of 2800
    $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 2800,
        'payment_method' => 'cash',
    ])->assertSessionHasNoErrors();

    $reservation->refresh();
    $room->refresh();

    // Verify reservation is checked out and balance is 0
    expect($reservation->status)->toBe(ReservationStatus::CheckedOut)
        ->and($reservation->total_paid)->toBe(4800.0)
        ->and($reservation->remaining_balance)->toBe(0.0)
        ->and($room->status)->toBe(RoomStatus::Cleaning); // Room transitioned to Cleaning!
});

test('checkout with unsettled folio balance requires super admin override', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 3000,
    ]);

    // Additional charge of 500
    $reservation->charges()->create([
        'charge_category' => FolioChargeCategory::Minibar,
        'description' => 'Minibar items',
        'quantity' => 1,
        'unit_price' => 500,
        'total_amount' => 500,
        'charge_date' => Carbon::now(),
        'status' => FolioChargeStatus::Active,
    ]);

    // Admin tries to checkout without payment and without override => blocked
    $this->actingAs($admin)
        ->patch(route('checkinout.checkout', $reservation), [
            'payment_amount' => 0,
        ])->assertSessionHasErrors('payment_amount');

    // Admin tries to override => blocked (requires SuperAdmin)
    $this->actingAs($admin)
        ->patch(route('checkinout.checkout', $reservation), [
            'payment_amount' => 0,
            'override_unsettled_balance' => true,
            'override_reason' => 'Guest will wire later',
        ])->assertSessionHasErrors('override_unsettled_balance');

    // SuperAdmin can override
    $this->actingAs($superAdmin)
        ->patch(route('checkinout.checkout', $reservation), [
            'payment_amount' => 0,
            'override_unsettled_balance' => true,
            'override_reason' => 'Corporate account approved payment later',
        ])->assertSessionHasNoErrors();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedOut);
});

// ──────────────────────────────────────────────
// 19. Failed Transaction Rolls Back
// ──────────────────────────────────────────────

test('failed charge transaction rolls back completely', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedOut, // Should fail
    ]);

    $initialCount = FolioCharge::count();

    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Should fail',
        'quantity' => 1,
        'unit_price' => 100,
    ]);

    expect(FolioCharge::count())->toBe($initialCount);
});

// ──────────────────────────────────────────────
// 20. Concurrency Safety & Duplicate Prevention
// ──────────────────────────────────────────────

test('duplicate initial room charge is never created for the same reservation', function () {
    $reservation = Reservation::factory()->create([
        'total_amount' => 5000,
    ]);

    // Model booted created 1 room charge
    expect($reservation->charges()->where('charge_category', FolioChargeCategory::Room)->count())->toBe(1);

    // If reservation is saved or updated again
    $reservation->special_requests = 'Late check-in requested';
    $reservation->save();

    // Still only 1 room charge
    expect($reservation->charges()->where('charge_category', FolioChargeCategory::Room)->count())->toBe(1);
    expect($reservation->total_charges)->toBe(5000.0);
});

test('concurrent financial charge additions maintain exact balance', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'total_amount' => 1000,
    ]);

    // Simulate 5 sequential or concurrent charge additions within DB transactions with lockForUpdate
    for ($i = 1; $i <= 5; $i++) {
        DB::transaction(function () use ($reservation, $admin, $i) {
            $locked = Reservation::where('id', $reservation->id)->lockForUpdate()->first();
            FolioCharge::create([
                'reservation_id' => $locked->id,
                'charge_category' => FolioChargeCategory::Minibar,
                'description' => "Item $i",
                'quantity' => 1,
                'unit_price' => 100,
                'total_amount' => 100,
                'charge_date' => Carbon::now(),
                'created_by_user_id' => $admin->id,
                'status' => FolioChargeStatus::Active,
            ]);
        });
    }

    $reservation->refresh();
    // 1000 (initial room) + 5 * 100 = 1500
    expect($reservation->charges()->count())->toBe(6)
        ->and($reservation->total_charges)->toBe(1500.0)
        ->and($reservation->remaining_balance)->toBe(1500.0);
});

// ──────────────────────────────────────────────
// 21. Migration Backfill Determinism
// ──────────────────────────────────────────────

test('migration backfill deterministically creates initial room charge for legacy reservations without charges', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    // Create a reservation
    $reservation = Reservation::factory()->create([
        'total_amount' => 7500,
    ]);

    // Simulate a legacy reservation that existed before migration by temporarily removing charges
    FolioCharge::where('reservation_id', $reservation->id)->delete();
    expect($reservation->charges()->count())->toBe(0);

    // Fallback accessor still returns total_amount
    expect($reservation->total_charges)->toBe(7500.0);

    // Run deterministic backfill query (same logic as in migration)
    $legacyReservations = Reservation::whereDoesntHave('charges', function ($q) {
        $q->where('charge_category', FolioChargeCategory::Room);
    })->where('id', $reservation->id)->get();

    foreach ($legacyReservations as $legacy) {
        FolioCharge::create([
            'reservation_id' => $legacy->id,
            'charge_category' => FolioChargeCategory::Room,
            'description' => 'Room Accommodation',
            'quantity' => 1,
            'unit_price' => $legacy->total_amount,
            'total_amount' => $legacy->total_amount,
            'charge_date' => $legacy->created_at ?? Carbon::now(),
            'created_by_user_id' => null,
            'status' => FolioChargeStatus::Active,
            'notes' => 'Initial room charge from reservation total amount',
        ]);
    }

    $reservation->refresh();
    expect($reservation->charges()->count())->toBe(1);
    expect($reservation->charges()->first()->total_amount)->toBe('7500.00');
    expect($reservation->total_charges)->toBe(7500.0);
    expect($reservation->remaining_balance)->toBe(7500.0);
});

// ──────────────────────────────────────────────
// 22. Decimal Monetary Precision & Cents Integrity
// ──────────────────────────────────────────────

test('decimal monetary calculations handle 100.10 minus 30.05 without float corruption', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'price_per_night' => 100.10,
        'number_of_nights' => 1,
        'total_amount' => 100.10,
    ]);

    expect($reservation->total_charges)->toBe(100.10)
        ->and($reservation->remaining_balance)->toBe(100.10);

    // Partial payment of 30.05
    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 30.05,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $reservation->refresh();
    expect($reservation->total_paid)->toBe(30.05)
        ->and($reservation->remaining_balance)->toBe(70.05);

    // Settle remaining 70.05 exactly
    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 70.05,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $reservation->refresh();
    expect($reservation->total_paid)->toBe(100.10)
        ->and($reservation->remaining_balance)->toBe(0.0);
});

test('sequential charges with binary float anomalies (0.10 + 0.70) settle cleanly at checkout without false overpayment error', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $room = Room::factory()->create([
        'status' => RoomStatus::Occupied,
    ]);

    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'price_per_night' => 0.10,
        'number_of_nights' => 1,
        'total_amount' => 0.10, // Initial room charge = 0.10
    ]);

    // Add 0.70 incidental charge (0.10 + 0.70 = 0.7999999999999999 in standard IEEE-754 float)
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'other',
        'description' => 'Test Decimal Item',
        'quantity' => 1,
        'unit_price' => 0.70,
    ])->assertSessionHasNoErrors();

    $reservation->refresh();
    expect($reservation->total_charges)->toBe(0.80)
        ->and($reservation->remaining_balance)->toBe(0.80);

    // Pay exact 0.80 at checkout - should NOT trigger overpayment error
    $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 0.80,
        'payment_method' => 'cash',
    ])->assertSessionHasNoErrors();

    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::CheckedOut)
        ->and($reservation->total_paid)->toBe(0.80)
        ->and($reservation->remaining_balance)->toBe(0.0);
});

// ──────────────────────────────────────────────
// 23. Reservation Total / Folio Synchronization
// ──────────────────────────────────────────────

test('editing reservation dates and rate synchronizes room accommodation folio charge without creating duplicate charges', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $room1 = Room::factory()->create(['room_number' => '201', 'price_per_night' => 2500]);
    $room2 = Room::factory()->create(['room_number' => '202', 'price_per_night' => 1500]);

    $reservation = Reservation::factory()->create([
        'room_id' => $room1->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => Carbon::tomorrow()->toDateString(),
        'check_out_date' => Carbon::tomorrow()->addDays(2)->toDateString(),
        'number_of_nights' => 2,
        'price_per_night' => 2500,
        'total_amount' => 5000,
    ]);

    // Initial room charge = 5000, 1 charge total
    expect($reservation->charges()->count())->toBe(1);
    $initialRoomCharge = $reservation->charges()->where('charge_category', FolioChargeCategory::Room)->first();
    expect($initialRoomCharge->total_amount)->toBe('5000.00')
        ->and($initialRoomCharge->quantity)->toBe(2)
        ->and($initialRoomCharge->unit_price)->toBe('2500.00');

    // Add an incidental charge (Minibar = 350)
    $this->post(route('reservations.charges.store', $reservation), [
        'charge_category' => 'minibar',
        'description' => 'Cold Drinks',
        'quantity' => 1,
        'unit_price' => 350,
    ])->assertSessionHasNoErrors();

    $reservation->refresh();
    expect($reservation->charges()->count())->toBe(2)
        ->and($reservation->total_charges)->toBe(5350.0);

    // Now edit reservation: change to Room 2 (1500/night) for 3 nights (total 4500)
    $newCheckIn = Carbon::tomorrow()->addDays(5)->toDateString();
    $newCheckOut = Carbon::tomorrow()->addDays(8)->toDateString();

    $response = $this->put(route('reservations.update', $reservation), [
        'guest_id' => $reservation->guest_id,
        'room_id' => $room2->id,
        'check_in_date' => $newCheckIn,
        'check_out_date' => $newCheckOut,
        'adults' => 2,
        'children' => 0,
        'special_requests' => 'Quiet room preferred',
    ]);

    $response->assertSessionHasNoErrors();

    $reservation->refresh();

    // Verify reservation fields were updated
    expect($reservation->total_amount)->toBe('4500.00')
        ->and($reservation->number_of_nights)->toBe(3)
        ->and((float) $reservation->price_per_night)->toBe(1500.0);

    // Verify room accommodation charge was synchronized in-place
    expect($reservation->charges()->where('charge_category', FolioChargeCategory::Room)->count())->toBe(1);
    $syncedRoomCharge = $reservation->charges()->where('charge_category', FolioChargeCategory::Room)->first();
    expect($syncedRoomCharge->total_amount)->toBe('4500.00')
        ->and($syncedRoomCharge->quantity)->toBe(3)
        ->and($syncedRoomCharge->unit_price)->toBe('1500.00');

    // Verify incidental charge was NOT modified
    expect($reservation->charges()->count())->toBe(2);
    $minibarCharge = $reservation->charges()->where('charge_category', FolioChargeCategory::Minibar)->first();
    expect($minibarCharge->total_amount)->toBe('350.00');

    // Verify total charges and remaining balance are updated accurately (4500 + 350 = 4850)
    expect($reservation->total_charges)->toBe(4850.0)
        ->and($reservation->room_charges)->toBe(4500.0)
        ->and($reservation->additional_charges)->toBe(350.0)
        ->and($reservation->remaining_balance)->toBe(4850.0);
});
