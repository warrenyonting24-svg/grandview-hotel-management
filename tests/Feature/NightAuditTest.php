<?php

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\FolioCharge;
use App\Models\Guest;
use App\Models\NightAudit;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\NightAuditStatus;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\NightAuditService;
use App\UserRole;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    Carbon::setTestNow('2026-09-21 10:00:00');
});

afterEach(function (): void {
    Carbon::setTestNow();
});

// =========================================================================
// PART 2 & PART 3: AUTHORIZATION
// =========================================================================

test('unauthenticated users cannot access Night Audit endpoints', function (): void {
    $audit = NightAudit::factory()->create(['audit_date' => '2026-09-20']);

    $this->get(route('night-audit.index'))->assertRedirect(route('login'));
    $this->get(route('night-audit.create'))->assertRedirect(route('login'));
    $this->post(route('night-audit.store'), ['audit_date' => '2026-09-20'])->assertRedirect(route('login'));
    $this->get(route('night-audit.show', $audit))->assertRedirect(route('login'));
});

test('customer role receives 403 on all Night Audit endpoints', function (): void {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $audit = NightAudit::factory()->create(['audit_date' => '2026-09-20']);

    $this->actingAs($customer)->get(route('night-audit.index'))->assertForbidden();
    $this->actingAs($customer)->get(route('night-audit.create'))->assertForbidden();
    $this->actingAs($customer)->post(route('night-audit.store'), ['audit_date' => '2026-09-20'])->assertForbidden();
    $this->actingAs($customer)->get(route('night-audit.show', $audit))->assertForbidden();
});

test('housekeeping role receives 403 on all Night Audit endpoints', function (): void {
    $housekeeping = User::factory()->create(['role' => UserRole::Housekeeping]);
    $audit = NightAudit::factory()->create(['audit_date' => '2026-09-20']);

    $this->actingAs($housekeeping)->get(route('night-audit.index'))->assertForbidden();
    $this->actingAs($housekeeping)->get(route('night-audit.create'))->assertForbidden();
    $this->actingAs($housekeeping)->post(route('night-audit.store'), ['audit_date' => '2026-09-20'])->assertForbidden();
    $this->actingAs($housekeeping)->get(route('night-audit.show', $audit))->assertForbidden();
});

test('maintenance role receives 403 on all Night Audit endpoints', function (): void {
    $maintenance = User::factory()->create(['role' => UserRole::Maintenance]);
    $audit = NightAudit::factory()->create(['audit_date' => '2026-09-20']);

    $this->actingAs($maintenance)->get(route('night-audit.index'))->assertForbidden();
    $this->actingAs($maintenance)->get(route('night-audit.create'))->assertForbidden();
    $this->actingAs($maintenance)->post(route('night-audit.store'), ['audit_date' => '2026-09-20'])->assertForbidden();
    $this->actingAs($maintenance)->get(route('night-audit.show', $audit))->assertForbidden();
});

test('admin can view Night Audit index and show pages', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $audit = NightAudit::factory()->create(['audit_date' => '2026-09-20']);

    $this->actingAs($admin)->get(route('night-audit.index'))->assertOk();
    $this->actingAs($admin)->get(route('night-audit.show', $audit))->assertOk();
});

test('admin cannot access create or execute Night Audit', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)->get(route('night-audit.create'))->assertForbidden();
    $this->actingAs($admin)->post(route('night-audit.store'), ['audit_date' => '2026-09-20'])->assertForbidden();
});

test('super_admin can access create and execute Night Audit', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $this->actingAs($superAdmin)->get(route('night-audit.create'))->assertOk();

    $response = $this->actingAs($superAdmin)->post(route('night-audit.store'), [
        'audit_date' => '2026-09-20',
        'notes' => 'Routine end-of-day close',
    ]);

    $audit = NightAudit::where('audit_date', '2026-09-20')->first();
    expect($audit)->not->toBeNull();

    $response->assertRedirect(route('night-audit.show', $audit));
    $response->assertSessionHas('success');
});

// =========================================================================
// ROUTE PRECEDENCE & PAGE RENDERING
// =========================================================================

test('GET /night-audit/create resolves to create route and renders create page, not show route', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $response = $this->actingAs($superAdmin)->get('/night-audit/create');
    $response->assertOk();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('night-audit/create')
        ->has('suggestedDate')
        ->has('alreadyRun')
    );
});

test('GET /night-audit renders index page with expected Inertia props', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    NightAudit::factory()->create(['audit_date' => '2026-09-19']);

    $response = $this->actingAs($admin)->get(route('night-audit.index'));
    $response->assertOk();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('night-audit/index')
        ->has('audits.data')
        ->has('lastAuditDate')
        ->has('nextAuditDate')
        ->has('canRunAudit')
    );
});

test('GET /night-audit/{nightAudit} renders show page with expected Inertia props', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $audit = NightAudit::factory()->create([
        'audit_date' => '2026-09-20',
        'status' => NightAuditStatus::Completed,
    ]);

    $response = $this->actingAs($admin)->get(route('night-audit.show', $audit));
    $response->assertOk();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('night-audit/show')
        ->where('audit.id', $audit->id)
        ->has('previousAudit')
        ->has('nextAudit')
    );
});

// =========================================================================
// BUSINESS-DATE VALIDATION & IDEMPOTENCY
// =========================================================================

test('future business dates are rejected by validation', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);

    // Current test date is 2026-09-21
    $response = $this->actingAs($superAdmin)->post(route('night-audit.store'), [
        'audit_date' => '2026-09-25',
    ]);

    $response->assertSessionHasErrors('audit_date');
    expect(NightAudit::count())->toBe(0);
});

test('duplicate audit for the same business date is rejected', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    NightAudit::factory()->create(['audit_date' => '2026-09-20']);

    $response = $this->actingAs($superAdmin)->post(route('night-audit.store'), [
        'audit_date' => '2026-09-20',
    ]);

    $response->assertSessionHasErrors('audit_date');
    expect(NightAudit::where('audit_date', '2026-09-20')->count())->toBe(1);
});

test('service throws RuntimeException on duplicate date attempt without mutating existing audit', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $original = NightAudit::factory()->create([
        'audit_date' => '2026-09-20',
        'notes' => 'Original notes',
        'total_revenue' => '500.00',
    ]);

    $service = app(NightAuditService::class);

    expect(fn () => $service->run('2026-09-20', $superAdmin->id, 'New notes'))
        ->toThrow(RuntimeException::class, 'A night audit has already been completed for 2026-09-20.');

    $refreshed = $original->fresh();
    expect($refreshed->notes)->toBe('Original notes')
        ->and($refreshed->total_revenue)->toBe('500.00')
        ->and(NightAudit::count())->toBe(1);
});

test('failed validation does not create a night_audit_runs row', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);

    $this->actingAs($superAdmin)->post(route('night-audit.store'), [
        'audit_date' => 'invalid-date',
    ])->assertSessionHasErrors('audit_date');

    expect(NightAudit::count())->toBe(0);
});

// =========================================================================
// SNAPSHOT ACCURACY & FINANCIAL BCMath PRECISION
// =========================================================================

test('audit accurately captures operational snapshot and exact BCMath financial metrics', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $guest = Guest::factory()->create();

    // 1. Rooms setup (4 active rooms with specific statuses, 1 inactive room)
    $roomOccupied = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    $roomAvailable = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $roomCleaning = Room::factory()->create(['status' => RoomStatus::Cleaning, 'is_active' => true]);
    $roomMaintenance = Room::factory()->create(['status' => RoomStatus::Maintenance, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => false]); // Inactive room ignored

    // 2. Arrivals on 2026-09-20:
    // Arrival A: checked in
    $resArrivalA = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomOccupied->id,
        'check_in_date' => '2026-09-20',
        'check_out_date' => '2026-09-23',
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => '100.10',
        'price_per_night' => '33.37',
        'number_of_nights' => 3,
    ]);

    // Arrival B: no-show
    Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomAvailable->id,
        'check_in_date' => '2026-09-20',
        'check_out_date' => '2026-09-22',
        'status' => ReservationStatus::NoShow,
        'total_amount' => '200.00',
    ]);

    // Arrival C: confirmed (scheduled/pending arrival)
    Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomAvailable->id,
        'check_in_date' => '2026-09-20',
        'check_out_date' => '2026-09-24',
        'status' => ReservationStatus::Confirmed,
        'total_amount' => '300.00',
    ]);

    // 3. Departures on 2026-09-20:
    // Departure D: checked in then checked out on departure date
    $resDepartureD = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomCleaning->id,
        'check_in_date' => '2026-09-17',
        'check_out_date' => '2026-09-20',
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => '150.00',
    ]);
    $resDepartureD->update(['status' => ReservationStatus::CheckedOut]);

    // Departure E: checked in (pending departure past scheduled checkout)
    Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomOccupied->id,
        'check_in_date' => '2026-09-18',
        'check_out_date' => '2026-09-20',
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => '80.00',
    ]);

    // 4. Overstay reservation:
    // Overstay F: scheduled check_out_date was 2026-09-18, still CheckedIn on 2026-09-20
    Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomOccupied->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-18',
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => '90.00',
    ]);

    // 5. Folio charges setup (verifying BCMath exact addition: 100.10 + 30.05 + 0.10):
    // $resArrivalA already has room accommodation charge of 100.10 via booted hook
    FolioCharge::factory()->create([
        'reservation_id' => $resArrivalA->id,
        'charge_category' => FolioChargeCategory::Minibar,
        'total_amount' => '30.05',
        'status' => FolioChargeStatus::Active,
        'charge_date' => '2026-09-20 12:00:00',
    ]);
    FolioCharge::factory()->create([
        'reservation_id' => $resArrivalA->id,
        'charge_category' => FolioChargeCategory::Laundry,
        'total_amount' => '0.10',
        'status' => FolioChargeStatus::Active,
        'charge_date' => '2026-09-20 14:00:00',
    ]);

    // Voided charge (must be ignored)
    FolioCharge::factory()->create([
        'reservation_id' => $resArrivalA->id,
        'charge_category' => FolioChargeCategory::Restaurant,
        'total_amount' => '999.99',
        'status' => FolioChargeStatus::Voided,
        'charge_date' => '2026-09-20 15:00:00',
    ]);

    // 6. Payments collected on 2026-09-20:
    // Payment 1: 100.10
    Payment::factory()->create([
        'reservation_id' => $resArrivalA->id,
        'amount' => '100.10',
        'payment_date' => '2026-09-20',
        'status' => PaymentStatus::Paid,
        'payment_method' => PaymentMethod::Card,
    ]);
    // Payment 2: 0.70
    Payment::factory()->create([
        'reservation_id' => $resArrivalA->id,
        'amount' => '0.70',
        'payment_date' => '2026-09-20',
        'status' => PaymentStatus::Paid,
        'payment_method' => PaymentMethod::Cash,
    ]);
    // Payment on another date (must not count towards 2026-09-20 payments collected)
    Payment::factory()->create([
        'reservation_id' => $resArrivalA->id,
        'amount' => '50.00',
        'payment_date' => '2026-09-19',
        'status' => PaymentStatus::Paid,
        'payment_method' => PaymentMethod::Cash,
    ]);

    // Execute the Night Audit for 2026-09-20
    $service = app(NightAuditService::class);
    $audit = $service->run('2026-09-20', $superAdmin->id, 'Precision testing audit');

    // Expected values:
    // Arrivals total: 3 (Arrival A, B, C)
    // Arrivals checked in: 1 (Arrival A)
    // Arrivals no show: 1 (Arrival B)
    expect($audit->arrivals_total)->toBe(3)
        ->and($audit->arrivals_checked_in)->toBe(1)
        ->and($audit->arrivals_no_show)->toBe(1);

    // Departures total: 2 (Departure D, E)
    // Departures checked out: 1 (Departure D)
    // Departures pending: 1 (Departure E)
    expect($audit->departures_total)->toBe(2)
        ->and($audit->departures_checked_out)->toBe(1)
        ->and($audit->departures_pending)->toBe(1);

    // In-house guests: 3 (Arrival A, Departure E, Overstay F - all status CheckedIn)
    // Overstays: 1 (Overstay F)
    expect($audit->in_house_total)->toBe(3)
        ->and($audit->overstays_count)->toBe(1);

    // Physical active room counts:
    expect($audit->rooms_occupied)->toBe(1)
        ->and($audit->rooms_available)->toBe(1)
        ->and($audit->rooms_cleaning)->toBe(1)
        ->and($audit->rooms_maintenance)->toBe(1);

    // Financial calculations:
    // Reservations covering 2026-09-20 with CheckedIn/CheckedOut:
    // - Res Arrival A (checked_in, 2026-09-20 to 2026-09-23): room charge = 100.10, incidental = 30.05 + 0.10 = 30.15
    // - Res Departure D (checked_out, 2026-09-17 to 2026-09-20): room charge = 150.00 (from sync)
    // - Res Departure E (checked_in, 2026-09-18 to 2026-09-20): room charge = 80.00 (from sync)
    // Total Accommodation Revenue: 100.10 + 150.00 + 80.00 = 330.10
    // Total Incidental Revenue: 30.15
    // Total Revenue: 330.10 + 30.15 = 360.25
    expect($audit->accommodation_revenue)->toBe('330.10')
        ->and($audit->incidental_revenue)->toBe('30.15')
        ->and($audit->total_revenue)->toBe('360.25');

    // Payments collected on 2026-09-20: 100.10 + 0.70 = 100.80
    expect($audit->payments_collected)->toBe('100.80');

    // Outstanding balances for all CheckedIn reservations:
    // In-house reservations: Res Arrival A (charges: 100.10 + 30.15 = 130.25; paid: 100.10 + 0.70 + 50.00 = 150.80)
    // Res Departure E (charges: 80.00; paid: 0.00)
    // Res Overstay F (charges: 90.00; paid: 0.00)
    // Total in-house charges: 130.25 + 80.00 + 90.00 = 300.25
    // Total in-house payments: 150.80
    // Outstanding balance: 300.25 - 150.80 = 149.45
    expect($audit->outstanding_balances)->toBe('149.45');
});

// =========================================================================
// PART 4 & PART 10: FINANCIAL INTEGRITY & SOURCE-OF-TRUTH SAFETY
// =========================================================================

test('running Night Audit does not modify reservations, rooms, guests, folio charges, or payments', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $guest = Guest::factory()->create(['first_name' => 'Original', 'last_name' => 'Guest']);
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => '2026-09-20',
        'check_out_date' => '2026-09-22',
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => '200.00',
    ]);

    $folioCharge = FolioCharge::factory()->create([
        'reservation_id' => $reservation->id,
        'charge_category' => FolioChargeCategory::Minibar,
        'total_amount' => '45.00',
        'status' => FolioChargeStatus::Active,
        'charge_date' => '2026-09-20',
    ]);

    $payment = Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => '100.00',
        'payment_date' => '2026-09-20',
        'status' => PaymentStatus::Paid,
    ]);

    // Record pre-audit state snapshots
    $chargesCountBefore = FolioCharge::count();
    $paymentsCountBefore = Payment::count();
    $reservationsCountBefore = Reservation::count();
    $roomsCountBefore = Room::count();
    $guestsCountBefore = Guest::count();

    // Execute Night Audit
    $service = app(NightAuditService::class);
    $service->run('2026-09-20', $superAdmin->id, 'Integrity verification run');

    // Verify row counts are unchanged (no phantom records created or deleted)
    expect(FolioCharge::count())->toBe($chargesCountBefore)
        ->and(Payment::count())->toBe($paymentsCountBefore)
        ->and(Reservation::count())->toBe($reservationsCountBefore)
        ->and(Room::count())->toBe($roomsCountBefore)
        ->and(Guest::count())->toBe($guestsCountBefore);

    // Verify existing records are completely unmutated
    expect($guest->fresh()->first_name)->toBe('Original')
        ->and($guest->fresh()->last_name)->toBe('Guest')
        ->and($room->fresh()->status)->toBe(RoomStatus::Occupied)
        ->and($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn)
        ->and($reservation->fresh()->total_amount)->toBe('200.00')
        ->and($folioCharge->fresh()->total_amount)->toBe('45.00')
        ->and($folioCharge->fresh()->status)->toBe(FolioChargeStatus::Active)
        ->and($payment->fresh()->amount)->toBe('100.00')
        ->and($payment->fresh()->status)->toBe(PaymentStatus::Paid);
});

// =========================================================================
// PART 8 & PART 9: OPERATOR ATTRIBUTION & BUSINESS DATE SEMANTICS
// =========================================================================

test('audit correctly attributes run_by_user_id and resolves runBy relationship', function (): void {
    $superAdmin = User::factory()->create([
        'name' => 'Auditor Warren',
        'role' => UserRole::SuperAdmin,
    ]);

    $service = app(NightAuditService::class);
    $audit = $service->run('2026-09-20', $superAdmin->id, 'Attribution test');

    expect($audit->run_by_user_id)->toBe($superAdmin->id)
        ->and($audit->runBy)->not->toBeNull()
        ->and($audit->runBy->name)->toBe('Auditor Warren');
});

test('historical completed night audits can be retrieved and viewed', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $audit1 = NightAudit::factory()->create(['audit_date' => '2026-09-18']);
    $audit2 = NightAudit::factory()->create(['audit_date' => '2026-09-19']);
    $audit3 = NightAudit::factory()->create(['audit_date' => '2026-09-20']);

    $response = $this->actingAs($admin)->get(route('night-audit.show', $audit2));
    $response->assertOk();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('night-audit/show')
        ->where('audit.id', $audit2->id)
        ->where('previousAudit.id', $audit1->id)
        ->where('nextAudit.id', $audit3->id)
    );
});

// =========================================================================
// PART 7: TRANSACTION SAFETY & ROLLBACK
// =========================================================================

test('audit execution rolls back transaction and persists no row if a failure occurs', function (): void {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);

    NightAudit::saving(function (): never {
        throw new Exception('Simulated database write failure');
    });

    $service = app(NightAuditService::class);

    expect(fn () => $service->run('2026-09-20', $superAdmin->id))
        ->toThrow(Exception::class, 'Simulated database write failure');

    expect(NightAudit::where('audit_date', '2026-09-20')->exists())->toBeFalse()
        ->and(NightAudit::count())->toBe(0);
});
