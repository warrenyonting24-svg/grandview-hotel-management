<?php

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use App\Services\RoomAvailabilityService;
use Carbon\Carbon;
use Database\Seeders\DemoDataSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);
    Artisan::call('db:seed', ['--class' => RolesAndPermissionsSeeder::class]);
});

test('1. all 35 new rooms are created and total room count is 45', function () {
    $expectedNewRooms = [
        '301', '302', '303', '304', '305',
        '401', '402', '403', '404', '405',
        '501', '502', '503', '504', '505',
        '601', '602', '603', '604', '605',
        '701', '702', '703', '704', '705',
        '801', '802', '803', '804', '805',
        '901', '902', '903', '904', '905',
    ];

    expect(Room::query()->count())->toBe(45)
        ->and(Room::query()->whereIn('room_number', $expectedNewRooms)->count())->toBe(35);

    // Stray room 998 must NOT exist
    expect(Room::query()->where('room_number', '998')->exists())->toBeFalse();
});

test('2. existing 10 rooms remain intact with original attributes and IDs', function () {
    $existingRoomNumbers = ['101', '102', '103', '104', '105', '201', '202', '203', '204', '205'];

    expect(Room::query()->whereIn('room_number', $existingRoomNumbers)->count())->toBe(10);

    $room101 = Room::query()->where('room_number', '101')->firstOrFail();
    expect($room101->floor)->toBe(1)
        ->and($room101->room_type)->toBe(RoomType::Single)
        ->and($room101->capacity)->toBe(1)
        ->and((int) $room101->price_per_night)->toBe(2800)
        ->and($room101->status)->toBe(RoomStatus::Occupied);

    $room205 = Room::query()->where('room_number', '205')->firstOrFail();
    expect($room205->floor)->toBe(2)
        ->and($room205->room_type)->toBe(RoomType::Suite)
        ->and($room205->capacity)->toBe(4)
        ->and((int) $room205->price_per_night)->toBe(10500)
        ->and($room205->status)->toBe(RoomStatus::Maintenance);
});

test('3. room numbers are strictly unique across the database', function () {
    $duplicates = Room::query()
        ->select('room_number')
        ->groupBy('room_number')
        ->havingRaw('count(*) > 1')
        ->count();

    expect($duplicates)->toBe(0);
});

test('4. floors are accurately mapped for all 45 rooms with exactly 5 rooms per floor', function () {
    $distinctFloors = Room::query()->distinct()->orderBy('floor')->pluck('floor')->all();
    expect($distinctFloors)->toBe([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    for ($floor = 1; $floor <= 9; $floor++) {
        $floorRooms = Room::query()->where('floor', $floor)->orderBy('room_number')->pluck('room_number')->all();
        $expected = array_map(fn ($i) => (string) ($floor * 100 + $i), range(1, 5));
        expect($floorRooms)->toBe($expected);
    }
});

test('5. room types are valid existing App\\RoomType enums', function () {
    $validTypes = RoomType::cases();
    $rooms = Room::query()->get();

    foreach ($rooms as $room) {
        expect(in_array($room->room_type, $validTypes, true))->toBeTrue();
    }
});

test('6. all 35 new rooms start in Available status and are active', function () {
    $newRooms = Room::query()
        ->whereNotIn('room_number', ['101', '102', '103', '104', '105', '201', '202', '203', '204', '205'])
        ->get();

    expect($newRooms)->toHaveCount(35);

    foreach ($newRooms as $room) {
        expect($room->status)->toBe(RoomStatus::Available)
            ->and($room->is_active)->toBeTrue();
    }
});

test('7. existing reservations and historical data remain intact', function () {
    expect(Reservation::query()->where('notes', 'like', 'Demo seed:%')->count())->toBe(17)
        ->and(Payment::query()->where('notes', 'Demo seed payment.')->count())->toBe(15);
});

test('8. front desk room rack discovers all 9 floors and preserves numerical ordering', function () {
    $admin = User::query()->where('email', 'admin@example.test')->firstOrFail();

    $response = $this->actingAs($admin)->get(route('front-desk.index'));

    $response->assertOk();
    $response->assertInertia(function (Assert $page) {
        $page->component('front-desk/index')
            ->has('allFloors', 9)
            ->where('allFloors', [1, 2, 3, 4, 5, 6, 7, 8, 9])
            ->has('roomRack', 45);

        // Verify ordering: floor 1 rooms first, floor 9 rooms last
        $page->where('roomRack.0.room_number', '101')
            ->where('roomRack.0.floor', 1)
            ->where('roomRack.44.room_number', '905')
            ->where('roomRack.44.floor', 9);
    });
});

test('9. seeder is idempotent and running twice does not duplicate rooms', function () {
    // Run second time
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    expect(Room::query()->count())->toBe(45);

    $duplicates = Room::query()
        ->select('room_number')
        ->groupBy('room_number')
        ->havingRaw('count(*) > 1')
        ->count();

    expect($duplicates)->toBe(0);

    for ($floor = 1; $floor <= 9; $floor++) {
        expect(Room::query()->where('floor', $floor)->count())->toBe(5);
    }
});

test('10. room availability service works seamlessly with the new rooms', function () {
    $service = app(RoomAvailabilityService::class);

    // Search for available rooms tomorrow for 2 nights
    $checkIn = Carbon::tomorrow()->toDateString();
    $checkOut = Carbon::tomorrow()->addDays(2)->toDateString();

    $availableRooms = $service->availableRooms($checkIn, $checkOut);

    // Should include newly added rooms like 301, 302, etc.
    $availableRoomNumbers = $availableRooms->pluck('room_number')->all();
    expect($availableRoomNumbers)->toContain('301', '302', '401', '501', '601', '701', '801', '901');
});

test('11. room move destinations include the new rooms where appropriate', function () {
    $frontDesk = User::query()->where('email', 'frontdesk@grandview.test')->firstOrFail();

    // Find an in-house reservation (e.g. room 101)
    $reservation = Reservation::query()
        ->where('status', ReservationStatus::CheckedIn)
        ->firstOrFail();

    $newDestinationRoom = Room::query()->where('room_number', '301')->firstOrFail();

    // Execute room move to new room 301
    $response = $this->actingAs($frontDesk)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newDestinationRoom->id,
        'reason' => 'Guest requested higher floor with skyline view',
    ]);

    $response->assertRedirect(route('reservations.show', $reservation));

    $reservation->refresh();
    expect($reservation->room_id)->toBe($newDestinationRoom->id);

    $newDestinationRoom->refresh();
    expect($newDestinationRoom->status)->toBe(RoomStatus::Occupied);
});

test('12. housekeeping recognizes the new rooms across all 9 floors', function () {
    $housekeepingUser = User::query()->where('email', 'housekeeping@grandview.test')->firstOrFail();

    $response = $this->actingAs($housekeepingUser)->get(route('housekeeping.index'));

    $response->assertOk();
    $response->assertInertia(function (Assert $page) {
        $page->component('housekeeping/index')
            ->has('rooms', 45);
    });
});
