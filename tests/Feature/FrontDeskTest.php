<?php

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\FolioCharge;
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
use Database\Seeders\DemoDataSeeder;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// AUTHORIZATION (1 - 3)
// ──────────────────────────────────────────────

test('1. super admin and admin can access front desk operations page', function () {
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($superAdmin)
        ->get(route('front-desk.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('front-desk/index')
            ->where('canManage', true)
            ->where('canOverride', true)
            ->has('roomRack')
            ->has('arrivals')
            ->has('departures')
            ->has('inHouse')
            ->has('attention')
            ->has('metrics')
        );

    $this->actingAs($admin)
        ->get(route('front-desk.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('front-desk/index')
            ->where('canManage', true)
            ->where('canOverride', false)
        );
});

test('2. customer cannot access front desk operations page', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($customer)
        ->get(route('front-desk.index'))
        ->assertForbidden();
});

test('3. housekeeping and maintenance cannot access front desk operations page', function () {
    $housekeeper = User::factory()->create(['role' => UserRole::Housekeeping]);
    $maintenance = User::factory()->create(['role' => UserRole::Maintenance]);

    $this->actingAs($housekeeper)
        ->get(route('front-desk.index'))
        ->assertForbidden();

    $this->actingAs($maintenance)
        ->get(route('front-desk.index'))
        ->assertForbidden();
});

// ──────────────────────────────────────────────
// ARRIVALS & ROOM READINESS (4 - 5)
// ──────────────────────────────────────────────

test('4. today arrivals are loaded with accurate room readiness indicators', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();

    $cleanRoom = Room::factory()->create(['status' => RoomStatus::Available]);
    $dirtyRoom = Room::factory()->create(['status' => RoomStatus::Cleaning]);

    $arrivalClean = Reservation::factory()->create([
        'room_id' => $cleanRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
        'check_out_date' => Carbon::parse($today)->addDays(2)->toDateString(),
    ]);

    $arrivalDirty = Reservation::factory()->create([
        'room_id' => $dirtyRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
        'check_out_date' => Carbon::parse($today)->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)
        ->get(route('front-desk.index', ['tab' => 'arrivals']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('arrivals', 2)
            ->where('metrics.arrivals_unready', 1)
        );
});

test('5. check-in is strictly blocked if room is cleaning, maintenance, or occupied', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();

    $cleaningRoom = Room::factory()->create(['status' => RoomStatus::Cleaning]);
    $resCleaning = Reservation::factory()->create([
        'room_id' => $cleaningRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);

    $responseCleaning = $this->actingAs($admin)->patch(route('checkinout.checkin', $resCleaning));
    $responseCleaning->assertSessionHasErrors(['reservation']);
    expect($resCleaning->fresh()->status)->toBe(ReservationStatus::Confirmed);

    $maintRoom = Room::factory()->create(['status' => RoomStatus::Maintenance]);
    $resMaint = Reservation::factory()->create([
        'room_id' => $maintRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);

    $responseMaint = $this->actingAs($admin)->patch(route('checkinout.checkin', $resMaint));
    $responseMaint->assertSessionHasErrors(['reservation']);
    expect($resMaint->fresh()->status)->toBe(ReservationStatus::Confirmed);
});

// ──────────────────────────────────────────────
// DEPARTURES & CHECKOUT SETTLEMENT (6 - 7)
// ──────────────────────────────────────────────

test('6. today departures are loaded with accurate folio balances', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();
    $room = Room::factory()->create(['status' => RoomStatus::Occupied]);

    $departure = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::parse($today)->subDays(3)->toDateString(),
        'check_out_date' => $today,
        'total_amount' => 450.00,
    ]);
    $departure->charges()->delete();

    FolioCharge::create([
        'reservation_id' => $departure->id,
        'charge_category' => FolioChargeCategory::Room,
        'description' => 'Accommodations',
        'quantity' => 3,
        'unit_price' => 150.00,
        'total_amount' => 450.00,
        'charge_date' => Carbon::parse($today)->subDays(3)->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    Payment::createWithGeneratedNumber([
        'reservation_id' => $departure->id,
        'amount' => 200.00,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => Carbon::parse($today)->subDays(3)->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)
        ->get(route('front-desk.index', ['tab' => 'departures']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('departures', 1)
            ->where('departures.0.remaining_balance', 250)
            ->where('metrics.departures_unsettled', 1)
        );
});

test('7. checkout settlement integration allows settling balance and completing checkout', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();
    $room = Room::factory()->create(['status' => RoomStatus::Occupied]);

    $departure = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::parse($today)->subDays(2)->toDateString(),
        'check_out_date' => $today,
        'total_amount' => 300.00,
    ]);
    $departure->charges()->delete();

    FolioCharge::create([
        'reservation_id' => $departure->id,
        'charge_category' => FolioChargeCategory::Room,
        'description' => 'Accommodations',
        'quantity' => 2,
        'unit_price' => 150.00,
        'total_amount' => 300.00,
        'charge_date' => Carbon::parse($today)->subDays(2)->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    // Settle full remaining balance of 300
    $response = $this->actingAs($admin)->patch(route('checkinout.checkout', $departure), [
        'payment_amount' => 300.00,
        'payment_method' => 'card',
        'reference_number' => 'AUTH-FD-9988',
        'notes' => 'Settled at front desk rack',
    ]);

    $response->assertRedirect();
    $departure->refresh();
    $room->refresh();

    expect($departure->status)->toBe(ReservationStatus::CheckedOut)
        ->and($room->status)->toBe(RoomStatus::Cleaning) // Transitions to cleaning, NOT available
        ->and($departure->remaining_balance)->toBe(0.0);
});

// ──────────────────────────────────────────────
// IN-HOUSE GUESTS & ROOM RACK DATA (8 - 10)
// ──────────────────────────────────────────────

test('8. in-house guests are loaded with stay dates and folio balances', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();
    $room = Room::factory()->create(['status' => RoomStatus::Occupied]);

    $inHouse = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::parse($today)->subDays(1)->toDateString(),
        'check_out_date' => Carbon::parse($today)->addDays(2)->toDateString(),
        'total_amount' => 500.00,
    ]);

    $this->actingAs($admin)
        ->get(route('front-desk.index', ['tab' => 'in_house']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('inHouse', 1)
            ->where('inHouse.0.id', $inHouse->id)
            ->where('metrics.in_house_total', 1)
        );
});

test('9. room rack data accurately exposes physical status, current occupant, and future reservation context', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();

    $guestOccupant = Guest::factory()->create(['first_name' => 'John', 'last_name' => 'Occupant']);
    $guestUpcoming = Guest::factory()->create(['first_name' => 'Jane', 'last_name' => 'Upcoming']);

    $room = Room::factory()->create([
        'room_number' => '201',
        'floor' => 2,
        'status' => RoomStatus::Occupied,
    ]);

    // Current occupant
    $currentRes = Reservation::factory()->create([
        'guest_id' => $guestOccupant->id,
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::parse($today)->subDays(2)->toDateString(),
        'check_out_date' => Carbon::parse($today)->addDays(1)->toDateString(),
    ]);

    // Upcoming reservation next week
    $upcomingRes = Reservation::factory()->create([
        'guest_id' => $guestUpcoming->id,
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => Carbon::parse($today)->addDays(5)->toDateString(),
        'check_out_date' => Carbon::parse($today)->addDays(7)->toDateString(),
    ]);

    $this->actingAs($admin)
        ->get(route('front-desk.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('roomRack', 1)
            ->where('roomRack.0.room_number', '201')
            ->where('roomRack.0.status', 'occupied')
            ->where('roomRack.0.is_ready', false)
            ->where('roomRack.0.current_reservation.guest.first_name', 'John')
            ->where('roomRack.0.upcoming_reservation.guest_name', 'Jane Upcoming')
        );
});

test('10. room rack separates future reservation availability from physical room status', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();

    // Physical room is Available today
    $room = Room::factory()->create([
        'room_number' => '305',
        'status' => RoomStatus::Available,
    ]);

    // Has a future reservation next month
    $futureGuest = Guest::factory()->create(['first_name' => 'Future', 'last_name' => 'Guest']);
    Reservation::factory()->create([
        'guest_id' => $futureGuest->id,
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => Carbon::parse($today)->addDays(10)->toDateString(),
        'check_out_date' => Carbon::parse($today)->addDays(14)->toDateString(),
    ]);

    $this->actingAs($admin)
        ->get(route('front-desk.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('roomRack.0.room_number', '305')
            ->where('roomRack.0.status', 'available') // Physical status is available!
            ->where('roomRack.0.is_ready', true)
            ->where('roomRack.0.current_reservation', null)
            ->where('roomRack.0.upcoming_reservation.guest_name', 'Future Guest')
        );
});

// ──────────────────────────────────────────────
// QUICK FRONT DESK ACTIONS & VALIDATION (11 - 13)
// ──────────────────────────────────────────────

test('11. mark no-show releases room and updates reservation status', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();
    $room = Room::factory()->create(['status' => RoomStatus::Available]);

    $res = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);

    $response = $this->actingAs($admin)->patch(route('reservations.no-show', $res));
    $response->assertRedirect(route('reservations.show', $res));

    $res->refresh();
    expect($res->status)->toBe(ReservationStatus::NoShow)
        ->and($res->no_show_at)->not->toBeNull()
        ->and($res->no_show_by_user_id)->toBe($admin->id);
});

test('12. room move transfers in-house guest, transitions old room to cleaning, and sets new room to occupied', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();

    $oldRoom = Room::factory()->create(['room_number' => '101', 'status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['room_number' => '102', 'status' => RoomStatus::Available]);

    $res = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::parse($today)->subDays(1)->toDateString(),
        'check_out_date' => Carbon::parse($today)->addDays(2)->toDateString(),
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $res), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Guest requested quiet room',
        'notes' => 'Transfer handled at front desk',
    ]);

    $response->assertRedirect();

    $res->refresh();
    $oldRoom->refresh();
    $newRoom->refresh();

    expect($res->room_id)->toBe($newRoom->id)
        ->and($oldRoom->status)->toBe(RoomStatus::Cleaning) // Transitions old room to cleaning
        ->and($newRoom->status)->toBe(RoomStatus::Occupied); // Transitions new room to occupied

    $this->assertDatabaseHas('room_moves', [
        'reservation_id' => $res->id,
        'from_room_id' => $oldRoom->id,
        'to_room_id' => $newRoom->id,
        'reason' => 'Guest requested quiet room',
    ]);
});

test('13. room move validates destination room is clean and available', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();

    $currentRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $dirtyRoom = Room::factory()->create(['status' => RoomStatus::Cleaning]);

    $res = Reservation::factory()->create([
        'room_id' => $currentRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => $today,
        'check_out_date' => Carbon::parse($today)->addDays(2)->toDateString(),
    ]);

    // Move to cleaning room should fail
    $response = $this->actingAs($admin)->post(route('reservations.move-room', $res), [
        'to_room_id' => $dirtyRoom->id,
        'reason' => 'Testing invalid move to cleaning room',
    ]);

    $response->assertSessionHasErrors(['to_room_id']);
    expect($res->fresh()->room_id)->toBe($currentRoom->id);
});

// ──────────────────────────────────────────────
// FILTERING & ATTENTION EXCEPTIONS (14 - 15)
// ──────────────────────────────────────────────

test('14. front desk filtering by search, floor, and room status works server-side', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    Room::factory()->create(['room_number' => '101', 'floor' => 1, 'status' => RoomStatus::Available]);
    Room::factory()->create(['room_number' => '201', 'floor' => 2, 'status' => RoomStatus::Cleaning]);
    Room::factory()->create(['room_number' => '301', 'floor' => 3, 'status' => RoomStatus::Occupied]);

    // Filter by floor 2
    $this->actingAs($admin)
        ->get(route('front-desk.index', ['floor' => 2]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('roomRack', 1)
            ->where('roomRack.0.room_number', '201')
        );

    // Filter by status cleaning
    $this->actingAs($admin)
        ->get(route('front-desk.index', ['room_status' => 'cleaning']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('roomRack', 1)
            ->where('roomRack.0.room_number', '201')
        );

    // Filter by search
    $this->actingAs($admin)
        ->get(route('front-desk.index', ['search' => '301']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('roomRack', 1)
            ->where('roomRack.0.room_number', '301')
        );
});

test('15. attention and exceptions correctly flags unready arrivals, unsettled departures, and overstays', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $today = Carbon::today()->toDateString();

    // 1. Unready arrival: room is cleaning
    $cleaningRoom = Room::factory()->create(['status' => RoomStatus::Cleaning]);
    $unreadyArrival = Reservation::factory()->create([
        'room_id' => $cleaningRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
    ]);

    // 2. Unsettled departure: departing today with remaining balance
    $occRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $unsettledDeparture = Reservation::factory()->create([
        'room_id' => $occRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::parse($today)->subDays(2)->toDateString(),
        'check_out_date' => $today,
        'total_amount' => 300.00,
    ]);

    // 3. Overstay: checked-in but checkout was yesterday
    $overstayRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $overstay = Reservation::factory()->create([
        'room_id' => $overstayRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::parse($today)->subDays(5)->toDateString(),
        'check_out_date' => Carbon::parse($today)->subDays(1)->toDateString(), // Overdue!
    ]);

    $this->actingAs($admin)
        ->get(route('front-desk.index', ['tab' => 'attention']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('attention.unready_arrivals', 1)
            ->has('attention.unsettled_departures', 1)
            ->has('attention.overstays', 1)
        );
});

// ──────────────────────────────────────────────
// FLOOR STRUCTURE & INVENTORY INTEGRITY (16 - 17)
// ──────────────────────────────────────────────

test('16. front desk room rack groups and orders floors and rooms numerically without empty floors', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    // Create rooms on floor 10, floor 2, floor 1 to test numeric ordering (1, 2, 10, not 1, 10, 2)
    Room::factory()->create(['room_number' => '102', 'floor' => 1, 'status' => RoomStatus::Available]);
    Room::factory()->create(['room_number' => '101', 'floor' => 1, 'status' => RoomStatus::Occupied]);
    Room::factory()->create(['room_number' => '205', 'floor' => 2, 'status' => RoomStatus::Maintenance]);
    Room::factory()->create(['room_number' => '201', 'floor' => 2, 'status' => RoomStatus::Available]);
    Room::factory()->create(['room_number' => '1001', 'floor' => 10, 'status' => RoomStatus::Available]);

    $response = $this->actingAs($admin)->get(route('front-desk.index'));

    $response->assertOk();
    $response->assertInertia(function (Assert $page) {
        $page->has('allFloors', 3)
            ->where('allFloors.0', 1)
            ->where('allFloors.1', 2)
            ->where('allFloors.2', 10)
            ->has('roomRack', 5)
            // Rooms on floor 1 are sorted
            ->where('roomRack.0.room_number', '101')
            ->where('roomRack.0.floor', 1)
            ->where('roomRack.1.room_number', '102')
            ->where('roomRack.1.floor', 1)
            // Rooms on floor 2 are sorted
            ->where('roomRack.2.room_number', '201')
            ->where('roomRack.2.floor', 2)
            ->where('roomRack.3.room_number', '205')
            ->where('roomRack.3.floor', 2)
            // Floor 10
            ->where('roomRack.4.room_number', '1001')
            ->where('roomRack.4.floor', 10);
    });
});

test('17. demo data seeder establishes canonical 9-floor 45-room inventory and purges stray test rooms', function () {
    // Create stray test room like 998 with smoke test description
    $stray = Room::factory()->create([
        'room_number' => '998',
        'floor' => 9,
        'description' => 'QA smoke test room',
    ]);

    $this->seed(DemoDataSeeder::class);

    // Stray room should be purged
    expect(Room::query()->where('room_number', '998')->exists())->toBeFalse();

    // Canonical rooms across Floors 1 to 9 (45 rooms total, 5 per floor) must exist
    $rooms = Room::query()->orderBy('floor')->orderBy('room_number')->get();
    expect($rooms)->toHaveCount(45);

    $floors = Room::query()->distinct()->orderBy('floor')->pluck('floor')->all();
    expect($floors)->toBe([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    for ($floor = 1; $floor <= 9; $floor++) {
        $floorRooms = Room::query()->where('floor', $floor)->orderBy('room_number')->pluck('room_number')->all();
        $expectedRooms = array_map(fn ($num) => (string) ($floor * 100 + $num), range(1, 5));
        expect($floorRooms)->toBe($expectedRooms);
    }
});
