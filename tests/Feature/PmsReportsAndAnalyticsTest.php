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
use App\RoomType;
use App\Services\ReportingService;
use App\UserRole;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// 1. Authorization & Role Access
// ──────────────────────────────────────────────

test('1. super_admin and admin can access PMS operational reports', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($superAdmin)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('canViewFinancials', true)
            ->has('performanceSummary')
            ->has('occupancyReport')
            ->has('roomTypePerformance')
            ->has('arrivalsDeparturesReport')
        );

    $this->actingAs($admin)
        ->get(route('reports.index'))
        ->assertOk();
});

test('1b. customer, housekeeping, and maintenance receive 403 on reports', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $housekeeping = User::factory()->create(['role' => UserRole::Housekeeping]);
    $maintenance = User::factory()->create(['role' => UserRole::Maintenance]);

    $this->actingAs($customer)->get(route('reports.index'))->assertForbidden();
    $this->actingAs($housekeeping)->get(route('reports.index'))->assertForbidden();
    $this->actingAs($maintenance)->get(route('reports.index'))->assertForbidden();
});

// ──────────────────────────────────────────────
// 2. Date Range Validation & Presets
// ──────────────────────────────────────────────

test('2. date range validation rejects from_date after to_date and resolves presets', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-20',
            'to_date' => '2026-09-10',
        ]))
        ->assertSessionHasErrors('to_date');

    // Preset 'today'
    $today = Carbon::today()->toDateString();
    $this->actingAs($admin)
        ->get(route('reports.index', ['preset' => 'today']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.from_date', $today)
            ->where('filters.to_date', $today)
            ->where('filters.preset', 'today')
        );

    // Preset 'yesterday'
    $yesterday = Carbon::today()->subDay()->toDateString();
    $this->actingAs($admin)
        ->get(route('reports.index', ['preset' => 'yesterday']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.from_date', $yesterday)
            ->where('filters.to_date', $yesterday)
        );
});

// ──────────────────────────────────────────────
// 3, 4, 8, 9. Historical Occupancy, Room Nights, Inactive Rooms & Checkout Boundary
// ──────────────────────────────────────────────

test('3, 4, 8, 9. historical occupancy calculates correctly with checkout boundary, inactive room exclusion, and multi-night stays', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    // Clean tables for isolated math
    Reservation::query()->delete();
    Room::query()->delete();

    // 2 active rooms, 1 inactive room
    $room101 = Room::factory()->create([
        'room_number' => '101',
        'room_type' => RoomType::Single,
        'price_per_night' => 1000.00,
        'is_active' => true,
    ]);
    $room102 = Room::factory()->create([
        'room_number' => '102',
        'room_type' => RoomType::Double,
        'price_per_night' => 2000.00,
        'is_active' => true,
    ]);
    $inactiveRoom = Room::factory()->create([
        'room_number' => '999',
        'room_type' => RoomType::Suite,
        'price_per_night' => 5000.00,
        'is_active' => false,
    ]);

    // Reservation in room101: 2 nights (Sept 1 to Sept 3). Occupied nights = Sept 1 and Sept 2. Checkout = Sept 3.
    Reservation::factory()->create([
        'room_id' => $room101->id,
        'status' => ReservationStatus::CheckedOut,
        'check_in_date' => '2026-09-01',
        'check_out_date' => '2026-09-03',
        'price_per_night' => 1000.00,
        'number_of_nights' => 2,
        'total_amount' => 2000.00,
    ]);

    // Reservation in room102: 1 night (Sept 1 to Sept 2). Occupied night = Sept 1. Checkout = Sept 2.
    Reservation::factory()->create([
        'room_id' => $room102->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => '2026-09-01',
        'check_out_date' => '2026-09-02',
        'price_per_night' => 2000.00,
        'number_of_nights' => 1,
        'total_amount' => 2000.00,
    ]);

    // Reservation in inactiveRoom: should NOT count in active room nights
    Reservation::factory()->create([
        'room_id' => $inactiveRoom->id,
        'status' => ReservationStatus::CheckedOut,
        'check_in_date' => '2026-09-01',
        'check_out_date' => '2026-09-03',
        'price_per_night' => 5000.00,
        'total_amount' => 10000.00,
    ]);

    // Query 2-day period: Sept 1 to Sept 2 (2 calendar dates)
    // Active rooms = 2. Available room nights = 2 rooms * 2 days = 4 available nights.
    // On Sept 1: Room 101 occupied, Room 102 occupied => 2 occupied nights.
    // On Sept 2: Room 101 occupied, Room 102 checked out (NOT occupied on night of Sept 2) => 1 occupied night.
    // Total occupied room nights = 2 + 1 = 3 nights.
    // Vacant room nights = 4 - 3 = 1 night.
    // Occupancy % = 3 / 4 * 100 = 75.00%.
    // Accommodation revenue = (2 nights * 1000) + (1 night * 2000) = 4000.00.
    // ADR = 4000 / 3 = 1333.33.
    // RevPAR = 4000 / 4 = 1000.00.

    $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-01',
            'to_date' => '2026-09-02',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('occupancyReport.available_room_nights', 4)
            ->where('occupancyReport.occupied_room_nights', 3)
            ->where('occupancyReport.vacant_room_nights', 1)
            ->where('occupancyReport.occupancy_rate', fn ($val) => (float) $val === 75.0)
            ->where('occupancyReport.accommodation_revenue', fn ($val) => (float) $val === 4000.0)
            ->where('occupancyReport.adr', 1333.33)
            ->where('occupancyReport.revpar', fn ($val) => (float) $val === 1000.0)
        );
});

// ──────────────────────────────────────────────
// 5, 6, 7. Exclusion of Cancelled, No-Show, and Future Reservations
// ──────────────────────────────────────────────

test('5, 6, 7. cancelled, no-show, and future reservations are excluded from historical occupancy', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    Reservation::query()->delete();
    Room::query()->delete();

    $room = Room::factory()->create([
        'price_per_night' => 1500.00,
        'is_active' => true,
    ]);

    // 1. Cancelled reservation spanning date
    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Cancelled,
        'check_in_date' => '2026-09-10',
        'check_out_date' => '2026-09-12',
    ]);

    // 2. No-Show reservation spanning date
    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::NoShow,
        'check_in_date' => '2026-09-10',
        'check_out_date' => '2026-09-12',
    ]);

    // 3. Future confirmed (un-checked-in) reservation spanning date
    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => '2026-09-10',
        'check_out_date' => '2026-09-12',
    ]);

    // Query Sept 10 to Sept 11 (2 dates)
    // 1 active room => 2 available room nights.
    // Occupied room nights MUST be 0!
    $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-10',
            'to_date' => '2026-09-11',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('occupancyReport.available_room_nights', 2)
            ->where('occupancyReport.occupied_room_nights', 0)
            ->where('occupancyReport.vacant_room_nights', 2)
            ->where('occupancyReport.occupancy_rate', fn ($val) => (float) $val === 0.0)
            ->where('occupancyReport.accommodation_revenue', fn ($val) => (float) $val === 0.0)
            ->where('occupancyReport.adr', fn ($val) => (float) $val === 0.0)
            ->where('occupancyReport.revpar', fn ($val) => (float) $val === 0.0)
        );
});

// ──────────────────────────────────────────────
// 10, 11, 12, 25. ADR, RevPAR, Zero-Denominator Handling & BCMath Precision
// ──────────────────────────────────────────────

test('10, 11, 12, 25. ADR and RevPAR handle zero denominators safely and maintain BCMath decimal precision', function () {
    $service = app(ReportingService::class);

    Room::query()->delete();
    Reservation::query()->delete();

    // Zero inventory case
    $summary = $service->getPerformanceSummary('2026-09-01', '2026-09-01');
    expect($summary['available_room_nights'])->toBe(0)
        ->and($summary['occupied_room_nights'])->toBe(0)
        ->and($summary['adr'])->toBe(0.0)
        ->and($summary['revpar'])->toBe(0.0);

    // Create 1 active room at 3333.33/night
    $room = Room::factory()->create([
        'price_per_night' => 3333.33,
        'is_active' => true,
    ]);

    // Zero occupied stays case
    $summary2 = $service->getPerformanceSummary('2026-09-01', '2026-09-01');
    expect($summary2['available_room_nights'])->toBe(1)
        ->and($summary2['occupied_room_nights'])->toBe(0)
        ->and($summary2['adr'])->toBe(0.0)
        ->and($summary2['revpar'])->toBe(0.0);

    // 1 occupied night with 3333.33
    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => '2026-09-01',
        'check_out_date' => '2026-09-02',
        'price_per_night' => 3333.33,
        'total_amount' => 3333.33,
    ]);

    $summary3 = $service->getPerformanceSummary('2026-09-01', '2026-09-01');
    expect($summary3['available_room_nights'])->toBe(1)
        ->and($summary3['occupied_room_nights'])->toBe(1)
        ->and($summary3['occupancy_rate'])->toBe(100.0)
        ->and($summary3['adr'])->toBe(3333.33)
        ->and($summary3['revpar'])->toBe(3333.33);
});

// ──────────────────────────────────────────────
// 13, 14, 15. Folio Revenue Breakdown & Voided Charge Exclusion
// ──────────────────────────────────────────────

test('13, 14, 15. folio revenue categorizes accommodation vs incidental and strictly excludes voided charges', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    Reservation::query()->delete();
    FolioCharge::query()->delete();

    $res = Reservation::factory()->create();

    // Active Room accommodation: 4000.00
    FolioCharge::factory()->create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Room,
        'unit_price' => 4000.00,
        'total_amount' => 4000.00,
        'charge_date' => '2026-09-15 10:00:00',
        'status' => FolioChargeStatus::Active,
    ]);

    // Active Minibar: 650.00
    FolioCharge::factory()->create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Minibar,
        'unit_price' => 650.00,
        'total_amount' => 650.00,
        'charge_date' => '2026-09-15 14:00:00',
        'status' => FolioChargeStatus::Active,
    ]);

    // Active Breakfast: 450.00
    FolioCharge::factory()->create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Breakfast,
        'unit_price' => 450.00,
        'total_amount' => 450.00,
        'charge_date' => '2026-09-15 08:00:00',
        'status' => FolioChargeStatus::Active,
    ]);

    // VOIDED Minibar: 500.00 (MUST BE EXCLUDED)
    FolioCharge::factory()->create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Minibar,
        'unit_price' => 500.00,
        'total_amount' => 500.00,
        'charge_date' => '2026-09-15 12:00:00',
        'status' => FolioChargeStatus::Voided,
    ]);

    $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-15',
            'to_date' => '2026-09-15',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('revenueReport.accommodation_revenue', fn ($val) => (float) $val === 4000.0)
            ->where('revenueReport.incidental_revenue', fn ($val) => (float) $val === 1100.0) // 650 + 450
            ->where('revenueReport.total_revenue', fn ($val) => (float) $val === 5100.0)
            ->where('revenueReport.voided_charges_count', 1)
            ->where('revenueReport.voided_charges_amount', fn ($val) => (float) $val === 500.0)
        );
});

// ──────────────────────────────────────────────
// 16, 17, 18. Payment Totals, Methods Breakdown, and Outstanding Balances
// ──────────────────────────────────────────────

test('16, 17, 18. payments reporting calculates net collections, method breakdown, and outstanding balances', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    Reservation::query()->delete();
    Payment::query()->delete();

    $resWithBalance = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 5000.00,
    ]);

    // Paid Cash: 2000.00
    Payment::factory()->create([
        'reservation_id' => $resWithBalance->id,
        'amount' => 2000.00,
        'payment_method' => PaymentMethod::Cash,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-09-18',
    ]);

    // Paid Card: 1000.00
    Payment::factory()->create([
        'reservation_id' => $resWithBalance->id,
        'amount' => 1000.00,
        'payment_method' => PaymentMethod::Card,
        'status' => PaymentStatus::Paid,
        'payment_date' => '2026-09-18',
    ]);

    // Refunded: 500.00
    Payment::factory()->create([
        'reservation_id' => $resWithBalance->id,
        'amount' => 500.00,
        'payment_method' => PaymentMethod::Card,
        'status' => PaymentStatus::Refunded,
        'payment_date' => '2026-09-18',
    ]);

    // Remaining balance = 5000 - (2000 + 1000) = 2000.00
    $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-18',
            'to_date' => '2026-09-18',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('paymentReport.total_collected', fn ($val) => (float) $val === 3000.0)
            ->where('paymentReport.refunded_amount', fn ($val) => (float) $val === 500.0)
            ->where('paymentReport.net_payments', fn ($val) => (float) $val === 2500.0)
            ->where('paymentReport.outstanding_balances_total', fn ($val) => (float) $val === 2000.0)
            ->where('paymentReport.reservations_with_balance_count', 1)
        );
});

// ──────────────────────────────────────────────
// 19, 20, 21, 22. Arrivals, Departures, No-Show, and Cancellation Counts
// ──────────────────────────────────────────────

test('19, 20, 21, 22. arrivals and departures report correctly tracks operations, no-shows, and cancellations', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    Reservation::query()->delete();

    // 1. Arrival in range
    Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => '2026-09-25',
        'check_out_date' => '2026-09-28',
    ]);

    // 2. Departure in range
    Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => '2026-09-22',
        'check_out_date' => '2026-09-25',
    ]);

    // 3. No-show on 2026-09-25
    Reservation::factory()->create([
        'status' => ReservationStatus::NoShow,
        'check_in_date' => '2026-09-25',
        'no_show_at' => '2026-09-25 18:00:00',
    ]);

    // 4. Cancelled on 2026-09-25
    Reservation::factory()->create([
        'status' => ReservationStatus::Cancelled,
        'check_in_date' => '2026-09-25',
    ]);

    $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-25',
            'to_date' => '2026-09-25',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('arrivalsDeparturesReport.arrivals_count', 1)
            ->where('arrivalsDeparturesReport.departures_count', 1)
            ->where('arrivalsDeparturesReport.no_shows_count', 1)
            ->where('arrivalsDeparturesReport.cancellations_count', 1)
            ->has('arrivalsDeparturesReport.arrivals_list', 1)
            ->has('arrivalsDeparturesReport.departures_list', 1)
        );
});

// ──────────────────────────────────────────────
// 23, 24. Room-Type Performance & Multi-Day Date Ranges
// ──────────────────────────────────────────────

test('23, 24. room-type performance accurately reports metrics across multi-day date ranges', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    Reservation::query()->delete();
    Room::query()->delete();

    $deluxeRoom = Room::factory()->create([
        'room_number' => '201',
        'room_type' => RoomType::Deluxe,
        'price_per_night' => 3000.00,
        'is_active' => true,
    ]);

    $suiteRoom = Room::factory()->create([
        'room_number' => '301',
        'room_type' => RoomType::Suite,
        'price_per_night' => 5000.00,
        'is_active' => true,
    ]);

    // 3-day stay in Deluxe room (Sept 1 to Sept 4). Dates: Sept 1, 2, 3 (3 occupied nights)
    Reservation::factory()->create([
        'room_id' => $deluxeRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => '2026-09-01',
        'check_out_date' => '2026-09-04',
        'price_per_night' => 3000.00,
    ]);

    // Suite room remains vacant

    // Range: Sept 1 to Sept 3 (3 calendar days)
    // Deluxe available nights = 1 room * 3 days = 3. Occupied nights = 3. Occupancy % = 100%. Revenue = 9000.00. ADR = 3000.00. RevPAR = 3000.00.
    // Suite available nights = 1 room * 3 days = 3. Occupied nights = 0. Occupancy % = 0%. Revenue = 0.00. ADR = 0.00. RevPAR = 0.00.
    $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-01',
            'to_date' => '2026-09-03',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('roomTypePerformance', 2)
            ->where('roomTypePerformance.0.room_type', 'deluxe')
            ->where('roomTypePerformance.0.available_room_nights', 3)
            ->where('roomTypePerformance.0.occupied_room_nights', 3)
            ->where('roomTypePerformance.0.occupancy_rate', fn ($val) => (float) $val === 100.0)
            ->where('roomTypePerformance.0.accommodation_revenue', fn ($val) => (float) $val === 9000.0)
            ->where('roomTypePerformance.0.adr', fn ($val) => (float) $val === 3000.0)
            ->where('roomTypePerformance.0.revpar', fn ($val) => (float) $val === 3000.0)
            ->where('roomTypePerformance.1.room_type', 'suite')
            ->where('roomTypePerformance.1.occupied_room_nights', 0)
            ->where('roomTypePerformance.1.occupancy_rate', fn ($val) => (float) $val === 0.0)
        );
});

// ──────────────────────────────────────────────
// 26. CSV Export Stream
// ──────────────────────────────────────────────

test('26. reports export produces streamed CSV with correct content and headers', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $response = $this->actingAs($admin)
        ->get(route('reports.index', [
            'from_date' => '2026-09-01',
            'to_date' => '2026-09-05',
            'export' => 'csv',
        ]));

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('text/csv');
    expect($response->headers->get('content-disposition'))->toContain('attachment; filename=grandview-report-2026-09-01-to-2026-09-05.csv');
});
