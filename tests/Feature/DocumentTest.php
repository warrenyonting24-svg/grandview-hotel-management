<?php

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomType;
use App\UserRole;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// A. Registration Card Tests
// ──────────────────────────────────────────────

test('authorized staff can view guest registration card with complete stay data', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $room = Room::factory()->create([
        'room_number' => '301',
        'room_type' => RoomType::Suite,
        'floor' => 3,
    ]);

    $guest = Guest::factory()->create([
        'first_name' => 'Eleanor',
        'last_name' => 'Vance',
        'email' => 'eleanor.vance@example.com',
        'phone' => '+63 917 123 4567',
        'address' => '456 Hill Crest Ave, Baguio City',
        'id_type' => 'passport',
        'id_number' => 'PASSPORT-A1234567',
    ]);

    $reservation = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-10-10',
        'check_out_date' => '2026-10-14',
        'number_of_nights' => 4,
        'adults' => 2,
        'children' => 1,
        'price_per_night' => '3500.00',
        'total_amount' => '14000.00',
        'special_requests' => 'Quiet room away from elevator, extra pillows',
        'status' => ReservationStatus::Confirmed,
    ]);

    $response = $this->get(route('reservations.registration-card', $reservation));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/documents/registration-card')
            ->has('reservation')
            ->where('reservation.id', $reservation->id)
            ->where('reservation.reservation_number', $reservation->reservation_number)
            ->where('reservation.guest.first_name', 'Eleanor')
            ->where('reservation.guest.last_name', 'Vance')
            ->where('reservation.guest.id_number', 'PASSPORT-A1234567')
            ->where('reservation.guest.address', '456 Hill Crest Ave, Baguio City')
            ->where('reservation.room.room_number', '301')
            ->where('reservation.number_of_nights', 4)
            ->where('reservation.adults', 2)
            ->where('reservation.children', 1)
            ->where('reservation.special_requests', 'Quiet room away from elevator, extra pillows')
            ->where('documentNumber', sprintf('REG-%05d', $reservation->id))
            ->has('hotelInfo')
            ->where('hotelInfo.name', 'Grandview Hotel & Suites')
        );
});

test('unauthenticated users cannot view registration card', function () {
    $reservation = Reservation::factory()->create();

    $this->get(route('reservations.registration-card', $reservation))
        ->assertRedirect(route('login'));
});

test('unauthorized staff roles are blocked from staff registration card', function () {
    $housekeeping = User::factory()->create(['role' => UserRole::Housekeeping]);
    $this->actingAs($housekeeping);

    $reservation = Reservation::factory()->create();

    $this->get(route('reservations.registration-card', $reservation))
        ->assertForbidden();
});

test('customer can view their own registration card in customer portal', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $reservation = Reservation::factory()->create([
        'customer_id' => $customer->id,
    ]);

    $this->actingAs($customer);

    $this->get(route('customer.reservations.registration-card', $reservation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/documents/registration-card')
            ->where('reservation.id', $reservation->id)
        );
});

test('customer cannot view another customers registration card', function () {
    $customer1 = User::factory()->create(['role' => UserRole::Customer]);
    $customer2 = User::factory()->create(['role' => UserRole::Customer]);

    $reservation = Reservation::factory()->create([
        'customer_id' => $customer1->id,
    ]);

    $this->actingAs($customer2);

    $this->get(route('customer.reservations.registration-card', $reservation))
        ->assertNotFound();
});

// ──────────────────────────────────────────────
// B. Folio / Invoice Tests
// ──────────────────────────────────────────────

test('authorized staff can view guest folio with accurate BCMath totals and itemized charges', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'price_per_night' => '4000.00',
        'number_of_nights' => 3,
        'total_amount' => '12000.00',
    ]);

    // Initial room charge is 12000.00
    // Add multiple incidental charges
    $reservation->charges()->create([
        'charge_category' => FolioChargeCategory::Restaurant,
        'description' => 'Dinner at The Grand Bistro',
        'quantity' => 2,
        'unit_price' => '850.50',
        'total_amount' => '1701.00',
        'charge_date' => Carbon::now(),
        'created_by_user_id' => $admin->id,
        'status' => FolioChargeStatus::Active,
    ]);

    $reservation->charges()->create([
        'charge_category' => FolioChargeCategory::Laundry,
        'description' => 'Express Dry Cleaning',
        'quantity' => 1,
        'unit_price' => '450.25',
        'total_amount' => '450.25',
        'charge_date' => Carbon::now(),
        'created_by_user_id' => $admin->id,
        'status' => FolioChargeStatus::Active,
    ]);

    // Add a partial payment
    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => '5000.00',
        'payment_method' => PaymentMethod::Card,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    // Expected:
    // Room charges: 12000.00
    // Incidental charges: 1701.00 + 450.25 = 2151.25
    // Total charges: 14151.25
    // Total paid: 5000.00
    // Remaining balance: 9151.25

    $response = $this->get(route('reservations.folio', $reservation));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/documents/folio')
            ->where('folioNumber', sprintf('FOL-%05d', $reservation->id))
            ->where('invoiceNumber', sprintf('INV-%05d', $reservation->id))
            ->where('reservation.room_charges', 12000)
            ->where('reservation.additional_charges', 2151.25)
            ->where('reservation.total_charges', 14151.25)
            ->where('reservation.total_paid', 5000)
            ->where('reservation.remaining_balance', 9151.25)
            ->has('reservation.charges', 3) // 1 room charge + 2 incidentals
            ->has('reservation.payments', 1)
        );
});

test('folio shows zero incidental charges when reservation has none', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'price_per_night' => '2500.00',
        'number_of_nights' => 2,
        'total_amount' => '5000.00',
    ]);

    $response = $this->get(route('reservations.folio', $reservation));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservation.room_charges', 5000)
            ->where('reservation.additional_charges', 0)
            ->where('reservation.total_charges', 5000)
            ->where('reservation.total_paid', 0)
            ->where('reservation.remaining_balance', 5000)
        );
});

test('folio displays zero remaining balance for fully paid reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'price_per_night' => '3000.00',
        'number_of_nights' => 2,
        'total_amount' => '6000.00',
    ]);

    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => '6000.00',
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->get(route('reservations.folio', $reservation));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservation.total_charges', 6000)
            ->where('reservation.total_paid', 6000)
            ->where('reservation.remaining_balance', 0)
        );
});

test('folio accurately displays checked-out reservation state', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $reservation = Reservation::factory()->create([
        'price_per_night' => '3000.00',
        'number_of_nights' => 1,
        'total_amount' => '3000.00',
        'status' => ReservationStatus::CheckedOut,
    ]);

    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => '3000.00',
        'payment_method' => PaymentMethod::Card,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->get(route('reservations.folio', $reservation));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservation.status', 'checked_out')
            ->where('reservation.remaining_balance', 0)
        );
});

test('unauthenticated users cannot view folio', function () {
    $reservation = Reservation::factory()->create();

    $this->get(route('reservations.folio', $reservation))
        ->assertRedirect(route('login'));
});

test('customer can view own folio and cannot view another customers folio', function () {
    $customer1 = User::factory()->create(['role' => UserRole::Customer]);
    $customer2 = User::factory()->create(['role' => UserRole::Customer]);

    $reservation = Reservation::factory()->create([
        'customer_id' => $customer1->id,
    ]);

    // Customer 1 views own folio
    $this->actingAs($customer1);
    $this->get(route('customer.reservations.folio', $reservation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/documents/folio')
            ->where('reservation.id', $reservation->id)
        );

    // Customer 2 gets 404
    $this->actingAs($customer2);
    $this->get(route('customer.reservations.folio', $reservation))
        ->assertNotFound();
});

// ──────────────────────────────────────────────
// C. Payment Receipt Tests
// ──────────────────────────────────────────────

test('authorized staff can view printable payment receipt with accurate balance reconciliation', function () {
    $cashier = User::factory()->create([
        'name' => 'Maricel Santos',
        'role' => UserRole::Admin,
    ]);
    $this->actingAs($cashier);

    $reservation = Reservation::factory()->create([
        'price_per_night' => '5000.00',
        'number_of_nights' => 2,
        'total_amount' => '10000.00',
    ]);

    // First partial payment: 4000.00
    $payment1 = Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => '4000.00',
        'payment_method' => PaymentMethod::Card,
        'payment_date' => Carbon::today()->toDateString(),
        'reference_number' => 'AUTH-TXN-987654',
        'status' => PaymentStatus::Paid,
        'notes' => 'Advance reservation deposit (Processed by Maricel Santos)',
    ]);

    // Reservation remaining is now 6000.00
    // When viewing payment1 receipt:
    // previousBalance = remaining (6000.00) + payment (4000.00) = 10000.00
    // amount paid = 4000.00
    // remaining balance = 6000.00

    $response = $this->get(route('payments.receipt', $payment1));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('payments/documents/receipt')
            ->where('receiptNumber', sprintf('REC-%06d', $payment1->id))
            ->where('payment.id', $payment1->id)
            ->where('payment.amount', '4000.00')
            ->where('payment.payment_method', 'card')
            ->where('payment.reference_number', 'AUTH-TXN-987654')
            ->where('recordedBy', 'Maricel Santos')
            ->where('previousBalance', 10000)
            ->where('remainingBalance', 6000)
            ->where('hotelInfo.name', 'Grandview Hotel & Suites')
        );
});

test('payment receipt for final settlement shows zero remaining balance', function () {
    $cashier = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($cashier);

    $reservation = Reservation::factory()->create([
        'price_per_night' => '3000.00',
        'number_of_nights' => 1,
        'total_amount' => '3000.00',
    ]);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => '3000.00',
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $response = $this->get(route('payments.receipt', $payment));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('previousBalance', 3000)
            ->where('remainingBalance', 0)
        );
});

test('unauthenticated users cannot view payment receipt', function () {
    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => Reservation::factory()->create()->id,
        'amount' => '2000.00',
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->get(route('payments.receipt', $payment))
        ->assertRedirect(route('login'));
});

test('unauthorized staff roles are forbidden from staff payment receipt', function () {
    $housekeeping = User::factory()->create(['role' => UserRole::Housekeeping]);
    $this->actingAs($housekeeping);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => Reservation::factory()->create()->id,
        'amount' => '2000.00',
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->get(route('payments.receipt', $payment))
        ->assertForbidden();
});

test('customer can view own payment receipt and cannot view another customers receipt', function () {
    $customer1 = User::factory()->create(['role' => UserRole::Customer]);
    $customer2 = User::factory()->create(['role' => UserRole::Customer]);

    $reservation = Reservation::factory()->create([
        'customer_id' => $customer1->id,
    ]);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => '1500.00',
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    // Customer 1 views own receipt
    $this->actingAs($customer1);
    $this->get(route('customer.payments.receipt', $payment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('payments/documents/receipt')
            ->where('payment.id', $payment->id)
        );

    // Customer 2 is blocked (404)
    $this->actingAs($customer2);
    $this->get(route('customer.payments.receipt', $payment))
        ->assertNotFound();
});
