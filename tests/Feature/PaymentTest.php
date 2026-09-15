<?php

use App\Models\Guest;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// 1-6. Role viewing authorization & 403
// ──────────────────────────────────────────────

test('super admin can view payments', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/index'));
});

test('admin can view payments', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/index'));
});

test('admin can view payments as an operational user', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/index'));
});

test('admin can view payments as a finance user', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('payments/index'));
});

test('housekeeping gets 403 viewing payments', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));

    $this->get(route('payments.index'))->assertForbidden();
});

test('maintenance gets 403 viewing payments', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));

    $this->get(route('payments.index'))->assertForbidden();
});

test('housekeeping and maintenance cannot access payment create, store or show', function () {
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);
    $payment = Payment::factory()->create(['reservation_id' => $reservation->id, 'amount' => 1000]);

    foreach ([UserRole::Housekeeping, UserRole::Maintenance] as $role) {
        $user = User::factory()->create(['role' => $role]);
        $this->actingAs($user);

        $this->get(route('payments.create'))->assertForbidden();
        $this->get(route('payments.show', $payment))->assertForbidden();
        $this->post(route('payments.store'), [
            'reservation_id' => $reservation->id,
            'amount' => 500,
            'payment_method' => 'cash',
            'payment_date' => now()->toDateString(),
        ])->assertForbidden();
    }
});

// ──────────────────────────────────────────────
// 7-10. Recording payment authorization
// ──────────────────────────────────────────────

test('super admin can record payment', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    $response = $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 2000,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
        'reference_number' => 'REF-1234',
        'notes' => 'Initial deposit',
    ]);

    $response->assertRedirect();
    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'amount' => '2000.00',
        'payment_method' => 'cash',
        'status' => 'paid',
    ]);
});

test('admin can record payment', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 1500,
        'payment_method' => 'card',
        'payment_date' => now()->toDateString(),
    ])->assertRedirect();

    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'amount' => '1500.00',
        'payment_method' => 'card',
    ]);
});

test('admin can record payment through operations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 3000,
        'payment_method' => 'bank_transfer',
        'payment_date' => now()->toDateString(),
    ])->assertRedirect();

    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'amount' => '3000.00',
        'payment_method' => 'bank_transfer',
    ]);
});

test('admin can record payment through finance', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 5000,
        'payment_method' => 'other',
        'payment_date' => now()->toDateString(),
    ])->assertRedirect();

    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'amount' => '5000.00',
        'payment_method' => 'other',
    ]);
});

// ──────────────────────────────────────────────
// 11-16. Payment business logic and validations
// ──────────────────────────────────────────────

test('payment number is generated automatically and cannot be manually overridden', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'payment_number' => 'CUSTOM-9999',
        'amount' => 1000,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
    ])->assertRedirect();

    $payment = Payment::where('reservation_id', $reservation->id)->first();
    expect($payment->payment_number)->toMatch('/^PAY-\d{6}$/');
    expect($payment->payment_number)->not->toBe('CUSTOM-9999');
});

test('sequential payments receive unique generated numbers', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    foreach ([1000, 2000] as $amount) {
        $this->post(route('payments.store'), [
            'reservation_id' => $reservation->id,
            'amount' => $amount,
            'payment_method' => 'cash',
            'payment_date' => now()->toDateString(),
        ])->assertRedirect();
    }

    $numbers = Payment::query()->pluck('payment_number');

    expect($numbers)->toHaveCount(2)
        ->and($numbers->unique())->toHaveCount(2)
        ->and($numbers->every(fn (string $number): bool => preg_match('/^PAY-\d{6}$/', $number) === 1))->toBeTrue();
});

test('existing payment numbers remain unchanged', function () {
    $payment = Payment::factory()->create(['payment_number' => 'PAY-000777']);

    expect($payment->fresh()->payment_number)->toBe('PAY-000777');
});

test('payment number generation skips an existing formatted number', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);
    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 1000,
        'payment_number' => 'PAY-000002',
    ]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 1000,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
    ])->assertRedirect();

    $numbers = Payment::query()->orderBy('id')->pluck('payment_number');

    expect($numbers->all())->toBe(['PAY-000002', 'PAY-000003']);
});

test('payment amount must be greater than zero', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 0,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
    ])->assertSessionHasErrors('amount');

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => -100,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
    ])->assertSessionHasErrors('amount');
});

test('payment status is controlled by the server', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 1000,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
        'status' => PaymentStatus::Refunded->value,
    ])->assertRedirect();

    expect(Payment::where('reservation_id', $reservation->id)->sole()->status)
        ->toBe(PaymentStatus::Paid);
});

test('payment cannot exceed remaining balance', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create(['total_amount' => 5000]);

    // Make an initial payment of 3000
    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 3000,
        'status' => PaymentStatus::Paid,
    ]);

    // Remaining is 2000, trying to pay 2001
    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 2000.01,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
    ])->assertSessionHasErrors('amount');

    // Paying exactly 2000 should succeed
    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 2000,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
    ])->assertRedirect();
});

test('cancelled reservation cannot receive payment', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $reservation = Reservation::factory()->create([
        'total_amount' => 5000,
        'status' => ReservationStatus::Cancelled,
    ]);

    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 1000,
        'payment_method' => 'cash',
        'payment_date' => now()->toDateString(),
    ])->assertSessionHasErrors('reservation_id');
});

test('multiple payments calculate total paid correctly', function () {
    $reservation = Reservation::factory()->create(['total_amount' => 10000]);

    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 2500,
        'status' => PaymentStatus::Paid,
    ]);
    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 3500,
        'status' => PaymentStatus::Paid,
    ]);
    // Refunded or voided should not count
    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 1000,
        'status' => PaymentStatus::Refunded,
    ]);

    $reservation->refresh();
    expect($reservation->total_paid)->toBe(6000.0);
});

test('remaining balance calculates correctly', function () {
    $reservation = Reservation::factory()->create(['total_amount' => 7500]);

    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 2500,
        'status' => PaymentStatus::Paid,
    ]);

    $reservation->refresh();
    expect($reservation->remaining_balance)->toBe(5000.0);

    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 5000,
        'status' => PaymentStatus::Paid,
    ]);

    $reservation->refresh();
    expect($reservation->remaining_balance)->toBe(0.0);
});

// ──────────────────────────────────────────────
// 17-19. Search, Filters, and Details display
// ──────────────────────────────────────────────

test('search works by payment number, guest name, and reservation number', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $guest1 = Guest::factory()->create(['first_name' => 'Alice', 'last_name' => 'Wonderland']);
    $res1 = Reservation::factory()->create(['guest_id' => $guest1->id, 'reservation_number' => 'RES-11111']);
    $payment1 = Payment::factory()->create([
        'reservation_id' => $res1->id,
        'payment_number' => 'PAY-000101',
    ]);

    $guest2 = Guest::factory()->create(['first_name' => 'Bob', 'last_name' => 'Builder']);
    $res2 = Reservation::factory()->create(['guest_id' => $guest2->id, 'reservation_number' => 'RES-22222']);
    $payment2 = Payment::factory()->create([
        'reservation_id' => $res2->id,
        'payment_number' => 'PAY-000202',
    ]);

    // Search by payment number
    $this->get(route('payments.index', ['search' => 'PAY-000101']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('payments.data', 1)
            ->where('payments.data.0.payment_number', 'PAY-000101'));

    // Search by guest name
    $this->get(route('payments.index', ['search' => 'Alice']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('payments.data', 1)
            ->where('payments.data.0.payment_number', 'PAY-000101'));

    // Search by reservation number
    $this->get(route('payments.index', ['search' => 'RES-22222']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('payments.data', 1)
            ->where('payments.data.0.payment_number', 'PAY-000202'));
});

test('filters work by payment method, status, and payment date', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $res = Reservation::factory()->create();

    $paymentCash = Payment::factory()->create([
        'reservation_id' => $res->id,
        'payment_method' => PaymentMethod::Cash,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-09-10',
    ]);

    $paymentCard = Payment::factory()->create([
        'reservation_id' => $res->id,
        'payment_method' => PaymentMethod::Card,
        'status' => PaymentStatus::Voided,
        'payment_date' => '2026-09-11',
    ]);

    // Filter by method
    $this->get(route('payments.index', ['payment_method' => 'cash']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('payments.data', 1)
            ->where('payments.data.0.id', $paymentCash->id));

    // Filter by status
    $this->get(route('payments.index', ['status' => 'voided']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('payments.data', 1)
            ->where('payments.data.0.id', $paymentCard->id));

    // Filter by date
    $this->get(route('payments.index', ['payment_date' => '2026-09-10']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('payments.data', 1)
            ->where('payments.data.0.id', $paymentCash->id));
});

test('payment details display correctly', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $guest = Guest::factory()->create(['first_name' => 'Charlie', 'last_name' => 'Brown']);
    $res = Reservation::factory()->create(['guest_id' => $guest->id, 'total_amount' => 8000]);
    $payment = Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 3000,
        'payment_number' => 'PAY-000777',
        'status' => PaymentStatus::Paid,
    ]);

    $this->get(route('payments.show', $payment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('payments/show')
            ->where('payment.payment_number', 'PAY-000777')
            ->where('reservationSummary.total', 8000)
            ->where('reservationSummary.paid', 3000)
            ->where('reservationSummary.remaining', 5000));
});
