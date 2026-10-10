<?php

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
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->finance = User::factory()->create(['role' => UserRole::Finance]);
    $this->manager = User::factory()->create(['role' => UserRole::Manager]);
    $this->frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $this->customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->guest = Guest::factory()->create();
    $this->room = Room::factory()->create(['price_per_night' => 2500.00]);
    $this->reservation = Reservation::factory()->create([
        'guest_id' => $this->guest->id,
        'room_id' => $this->room->id,
        'status' => ReservationStatus::Confirmed,
        'total_amount' => 5000.00,
    ]);
});

test('finance user can view cash reconciliation page with metrics and workspace', function () {
    $today = Carbon::today()->toDateString();

    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 3000.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => $today,
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($this->finance)
        ->get(route('finance.reconciliations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('finance/reconciliations/index')
            ->has('reconciliations')
            ->has('workspace')
            ->has('metrics')
            ->where('metrics.expected_cash', 3000)
            ->where('can.reconcile', true)
        );
});

test('finance user can fetch period data via json endpoint', function () {
    $today = Carbon::today()->toDateString();

    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 1500.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => $today,
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($this->finance)
        ->getJson(route('finance.reconciliations.period', [
            'date' => $today,
            'shift' => 'daily',
        ]))
        ->assertOk()
        ->assertJsonPath('date', $today)
        ->assertJsonPath('shift', 'daily')
        ->assertJsonPath('cash_amount', 1500)
        ->assertJsonPath('cash_count', 1);
});

test('finance user can save a cash reconciliation draft', function () {
    $date = Carbon::today()->toDateString();

    $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $date,
            'shift' => 'daily',
            'opening_cash_amount' => 5000.00,
            'actual_cash_amount' => 5000.00,
            'notes' => 'Draft shift opening counts',
            'action' => 'save_draft',
        ])
        ->assertRedirect(route('finance.reconciliations.index'))
        ->assertSessionHas('success');

    $draft = CashReconciliation::where('shift', 'daily')->first();
    expect($draft)->not->toBeNull();
    expect($draft->status)->toBe('draft');
    expect((float) $draft->opening_cash_amount)->toEqual(5000.0);
    expect($draft->reference_number)->not->toBeNull();
});

test('reconciliation calculates zero variance as balanced', function () {
    $date = Carbon::today()->toDateString();

    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 2000.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => $date,
        'status' => PaymentStatus::Paid,
    ]);

    // Expected drawer cash = 1000 opening float + 2000 expected cash = 3000
    $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $date,
            'shift' => 'daily',
            'opening_cash_amount' => 1000.00,
            'actual_cash_amount' => 3000.00,
            'action' => 'submit_review',
        ])
        ->assertRedirect(route('finance.reconciliations.index'));

    $reconciliation = CashReconciliation::latest('id')->first();
    expect($reconciliation)->not->toBeNull();
    expect((float) $reconciliation->difference_amount)->toEqual(0.0);
    expect($reconciliation->status)->toBe('pending_review');
});

test('reconciliation calculates shortage when actual is less than expected', function () {
    $date = Carbon::today()->toDateString();

    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 4000.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => $date,
        'status' => PaymentStatus::Paid,
    ]);

    // Expected drawer cash = 1000 opening + 4000 expected = 5000. Actual = 4800 => Shortage -200
    $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $date,
            'shift' => 'daily',
            'opening_cash_amount' => 1000.00,
            'actual_cash_amount' => 4800.00,
            'discrepancy_reason' => 'Shortage of 200 PHP under investigation with cashier.',
            'action' => 'submit_review',
        ])
        ->assertRedirect(route('finance.reconciliations.index'));

    $reconciliation = CashReconciliation::latest('id')->first();
    expect((float) $reconciliation->difference_amount)->toEqual(-200.0);
    expect($reconciliation->status)->toBe('discrepancy');
});

test('reconciliation calculates overage when actual is more than expected', function () {
    $date = Carbon::today()->toDateString();

    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 2000.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => $date,
        'status' => PaymentStatus::Paid,
    ]);

    // Expected drawer cash = 1000 + 2000 = 3000. Actual = 3150 => Overage +150
    $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $date,
            'shift' => 'daily',
            'opening_cash_amount' => 1000.00,
            'actual_cash_amount' => 3150.00,
            'discrepancy_reason' => 'Unclaimed cash change overage left at front desk.',
            'action' => 'submit_review',
        ])
        ->assertRedirect(route('finance.reconciliations.index'));

    $reconciliation = CashReconciliation::latest('id')->first();
    expect((float) $reconciliation->difference_amount)->toEqual(150.0);
    expect($reconciliation->status)->toBe('discrepancy');
});

test('discrepancy requires an explanation of at least 5 characters', function () {
    $date = Carbon::today()->toDateString();

    Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 2000.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => $date,
        'status' => PaymentStatus::Paid,
    ]);

    // Variance exists without valid reason
    $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $date,
            'shift' => 'daily',
            'opening_cash_amount' => 1000.00,
            'actual_cash_amount' => 3150.00,
            'discrepancy_reason' => 'abc',
            'action' => 'submit_review',
        ])
        ->assertSessionHasErrors(['discrepancy_reason']);
});

test('prevents duplicate non-draft submissions for the same business date and shift', function () {
    $date = Carbon::today()->toDateString();

    CashReconciliation::create([
        'reference_number' => 'CR-20261010-0001',
        'reconciliation_date' => $date,
        'shift' => 'morning',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 1000,
        'expected_cash_amount' => 2000,
        'actual_cash_amount' => 3000,
        'difference_amount' => 0,
        'status' => 'pending_review',
    ]);

    $this->actingAs($this->finance)
        ->post(route('finance.reconciliations.store'), [
            'reconciliation_date' => $date,
            'shift' => 'morning',
            'opening_cash_amount' => 1000,
            'actual_cash_amount' => 3000,
            'action' => 'submit_review',
        ])
        ->assertSessionHasErrors(['shift']);
});

test('prevents double-counting payments already tied to completed reconciliations', function () {
    $date = Carbon::today()->toDateString();

    $payment = Payment::factory()->create([
        'reservation_id' => $this->reservation->id,
        'amount' => 5000.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => $date,
        'status' => PaymentStatus::Paid,
    ]);

    $reconciliation = CashReconciliation::create([
        'reference_number' => 'CR-20261010-0002',
        'reconciliation_date' => $date,
        'shift' => 'morning',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 1000,
        'expected_cash_amount' => 5000,
        'actual_cash_amount' => 6000,
        'difference_amount' => 0,
        'status' => 'reconciled',
    ]);

    $reconciliation->payments()->attach($payment->id, [
        'payment_method' => 'cash',
        'amount' => 5000.00,
    ]);

    // When querying another shift (e.g. afternoon), the payment already reconciled should not be counted again
    $response = $this->actingAs($this->finance)
        ->getJson(route('finance.reconciliations.period', [
            'date' => $date,
            'shift' => 'afternoon',
        ]))
        ->assertOk();

    expect($response->json('cash_amount'))->toEqual(0);
});

test('supervisor or manager can sign off on discrepancy notes', function () {
    $date = Carbon::today()->toDateString();

    $reconciliation = CashReconciliation::create([
        'reference_number' => 'CR-20261010-0003',
        'reconciliation_date' => $date,
        'shift' => 'daily',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 1000,
        'expected_cash_amount' => 2000,
        'actual_cash_amount' => 2900,
        'difference_amount' => -100,
        'status' => 'discrepancy',
        'discrepancy_reason' => 'Minor change shortage logged.',
    ]);

    $this->actingAs($this->manager)
        ->post(route('finance.reconciliations.review', $reconciliation), [
            'notes' => 'Investigated and approved minor discrepancy write-off.',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $reconciliation->refresh();
    expect($reconciliation->status)->toBe('reviewed');
    expect($reconciliation->verified_by_user_id)->toBe($this->manager->id);
    expect($reconciliation->reviewed_at)->not->toBeNull();
});

test('authorized user can approve and close reconciliation', function () {
    $date = Carbon::today()->toDateString();

    $reconciliation = CashReconciliation::create([
        'reference_number' => 'CR-20261010-0004',
        'reconciliation_date' => $date,
        'shift' => 'daily',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 1000,
        'expected_cash_amount' => 2000,
        'actual_cash_amount' => 3000,
        'difference_amount' => 0,
        'status' => 'pending_review',
    ]);

    $this->actingAs($this->manager)
        ->post(route('finance.reconciliations.approve', $reconciliation))
        ->assertRedirect()
        ->assertSessionHas('success');

    $reconciliation->refresh();
    expect($reconciliation->status)->toBe('reconciled');
    expect($reconciliation->approved_by_user_id)->toBe($this->manager->id);
    expect($reconciliation->closed_at)->not->toBeNull();
});

test('completed reconciliation cannot be modified', function () {
    $date = Carbon::today()->toDateString();

    $reconciliation = CashReconciliation::create([
        'reference_number' => 'CR-20261010-0005',
        'reconciliation_date' => $date,
        'shift' => 'daily',
        'recorded_by_user_id' => $this->finance->id,
        'opening_cash_amount' => 1000,
        'expected_cash_amount' => 2000,
        'actual_cash_amount' => 3000,
        'difference_amount' => 0,
        'status' => 'reconciled',
    ]);

    $this->actingAs($this->finance)
        ->put(route('finance.reconciliations.update', $reconciliation), [
            'opening_cash_amount' => 1000,
            'actual_cash_amount' => 4000,
            'action' => 'save_draft',
        ])
        ->assertStatus(422);
});

test('unauthorized front desk and customer cannot access cash reconciliation', function () {
    $this->actingAs($this->frontDesk)
        ->get(route('finance.reconciliations.index'))
        ->assertForbidden();

    $this->actingAs($this->customer)
        ->get(route('finance.reconciliations.index'))
        ->assertForbidden();
});

test('reconciliation history can be exported to csv', function () {
    $this->actingAs($this->finance)
        ->get(route('finance.reconciliations.export'))
        ->assertOk()
        ->assertHeader('content-type', 'text/csv; charset=UTF-8');
});
