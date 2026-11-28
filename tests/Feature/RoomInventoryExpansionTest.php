<?php

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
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
    Artisan::call('db:seed', ['--class' => RolesAndPermissionsSeeder::class]);
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);
});

test('1. all 45 rooms across 9 floors are seeded cleanly', function () {
    expect(Room::query()->count())->toBe(45);
    expect(Room::query()->where('room_number', '998')->exists())->toBeFalse();

    $distinctFloors = Room::query()->distinct()->orderBy('floor')->pluck('floor')->all();
    expect($distinctFloors)->toBe([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    for ($floor = 1; $floor <= 9; $floor++) {
        $floorRooms = Room::query()->where('floor', $floor)->orderBy('room_number')->pluck('room_number')->all();
        $expected = array_map(fn ($i) => (string) ($floor * 100 + $i), range(1, 5));
        expect($floorRooms)->toBe($expected);
    }
});

test('2. room attributes and room type links are valid', function () {
    $room101 = Room::query()->where('room_number', '101')->firstOrFail();
    expect($room101->floor)->toBe(1)
        ->and($room101->room_type)->toBe(RoomType::Single)
        ->and($room101->room_type_id)->not->toBeNull()
        ->and($room101->capacity)->toBe(1)
        ->and((int) $room101->price_per_night)->toBe(2800)
        ->and($room101->status)->toBe(RoomStatus::Available);

    $room205 = Room::query()->where('room_number', '205')->firstOrFail();
    expect($room205->floor)->toBe(2)
        ->and($room205->room_type)->toBe(RoomType::Suite)
        ->and($room205->capacity)->toBe(4)
        ->and((int) $room205->price_per_night)->toBe(10500)
        ->and($room205->status)->toBe(RoomStatus::Maintenance);
});

test('3. room numbers are strictly unique and seeder is idempotent', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    expect(Room::query()->count())->toBe(45);

    $duplicates = Room::query()
        ->select('room_number')
        ->groupBy('room_number')
        ->havingRaw('count(*) > 1')
        ->count();

    expect($duplicates)->toBe(0);
});

test('4. reservations, payments, and availability calendar work with all 45 rooms', function () {
    expect(Reservation::query()->where('notes', 'like', 'Demo seed:%')->count())->toBe(17)
        ->and(Payment::query()->where('notes', 'Demo seed payment.')->count())->toBe(15);

    $service = app(RoomAvailabilityService::class);
    $availableRooms = $service->availableRooms(
        Carbon::tomorrow()->toDateString(),
        Carbon::tomorrow()->addDays(2)->toDateString(),
    );
    expect($availableRooms->pluck('room_number')->all())
        ->toContain('301', '302', '401', '501', '601', '701', '801', '901');

    $admin = User::query()->where('email', 'admin@example.test')->firstOrFail();
    $this->actingAs($admin)
        ->get(route('admin.availability.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/availability/index')
            ->has('rows', 45));
});
