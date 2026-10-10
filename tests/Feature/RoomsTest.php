<?php

use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use App\UserRole;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('super admin can view rooms', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('rooms.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('rooms/index'));
});

test('admin can view rooms', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('rooms.index'))->assertOk();
});

test('staff room rows show current and nearest upcoming reservation context', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    $tomorrow = now()->addDay()->toDateString();

    $currentRoom = Room::factory()->create([
        'room_number' => '101',
        'status' => RoomStatus::Occupied,
    ]);
    $currentReservation = Reservation::factory()->create([
        'room_id' => $currentRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => now()->subDay()->toDateString(),
        'check_out_date' => $tomorrow,
    ]);

    $upcomingRoom = Room::factory()->create([
        'room_number' => '102',
        'status' => RoomStatus::Available,
    ]);
    $upcomingReservation = Reservation::factory()->create([
        'room_id' => $upcomingRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $tomorrow,
        'check_out_date' => now()->addDays(3)->toDateString(),
    ]);
    Reservation::factory()->create([
        'room_id' => $upcomingRoom->id,
        'status' => ReservationStatus::CheckedOut,
        'check_in_date' => now()->subDays(5)->toDateString(),
        'check_out_date' => now()->subDays(3)->toDateString(),
    ]);

    $this->get(route('rooms.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('rooms.data.0.id', $currentRoom->id)
            ->where('rooms.data.0.current_reservation.id', $currentReservation->id)
            ->where('rooms.data.0.current_reservation.guest.id', $currentReservation->guest_id)
            ->where('rooms.data.0.upcoming_reservation', null)
            ->where('rooms.data.1.id', $upcomingRoom->id)
            ->where('rooms.data.1.current_reservation', null)
            ->where('rooms.data.1.upcoming_reservation.id', $upcomingReservation->id)
            ->where('rooms.data.1.upcoming_reservation.guest.id', $upcomingReservation->guest_id));
});

test('customer can view rooms', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $this->get(route('rooms.index'))->assertOk();
});

test('customer rooms show date-unavailable rooms without a booking action', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $unavailableRoom = Room::factory()->create([
        'room_number' => '101',
        'status' => RoomStatus::Available,
    ]);
    $availableRoom = Room::factory()->create([
        'room_number' => '102',
        'status' => RoomStatus::Available,
    ]);

    $checkIn = now()->addDays(5)->toDateString();
    $checkOut = now()->addDays(7)->toDateString();

    Reservation::factory()->create([
        'room_id' => $unavailableRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
    ]);

    $this->actingAs($customer)
        ->get(route('rooms.index', [
            'check_in_date' => $checkIn,
            'check_out_date' => $checkOut,
        ]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('dates.check_in_date', $checkIn)
            ->where('dates.check_out_date', $checkOut)
            ->where('rooms.data.0.id', $unavailableRoom->id)
            ->where('rooms.data.0.is_available_for_dates', false)
            ->where('rooms.data.1.id', $availableRoom->id)
            ->where('rooms.data.1.is_available_for_dates', true));
});

test('housekeeping role can access rooms', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));

    $this->get(route('rooms.index'))->assertOk();
});

test('legacy maintenance role cannot access rooms', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));

    $this->get(route('rooms.index'))->assertForbidden();
});

test('customers and legacy roles cannot create or edit rooms', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $room = Room::factory()->create();

    $this->actingAs($user);

    $this->get(route('rooms.create'))->assertForbidden();
    $this->post(route('rooms.store'), roomPayload())->assertForbidden();
    $this->get(route('rooms.edit', $room))->assertForbidden();
    $this->patch(route('rooms.update', $room), roomPayload())->assertForbidden();
})->with([
    UserRole::Customer,
    UserRole::Housekeeping,
    UserRole::Maintenance,
]);

test('super admin can create a room', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $response = $this->post(route('rooms.store'), roomPayload());

    $response->assertRedirect(route('rooms.index', absolute: false));
    $this->assertDatabaseHas('rooms', [
        'room_number' => '101',
        'room_type' => RoomType::Single->value,
        'status' => RoomStatus::Available->value,
    ]);
});

test('staff can create and replace a room image', function () {
    Storage::fake('public');
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->post(route('rooms.store'), [
        ...roomPayload(),
        'image' => UploadedFile::fake()->image('room-one.jpg'),
    ])->assertRedirect();

    $room = Room::where('room_number', '101')->firstOrFail();
    $originalImagePath = $room->image_path;

    Storage::disk('public')->assertExists($originalImagePath);

    $this->patch(route('rooms.update', $room), [
        ...roomPayload(),
        'room_number' => '202',
        'image' => UploadedFile::fake()->image('room-two.png'),
    ])->assertRedirect();

    $updatedRoom = $room->fresh();

    expect($updatedRoom->image_path)->not->toBe($originalImagePath);
    Storage::disk('public')->assertMissing($originalImagePath);
    Storage::disk('public')->assertExists($updatedRoom->image_path);
});

test('room images reject invalid and oversized uploads', function () {
    Storage::fake('public');
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->post(route('rooms.store'), [
        ...roomPayload(),
        'image' => UploadedFile::fake()->create('room.txt', 10, 'text/plain'),
    ])->assertSessionHasErrors('image');

    $this->post(route('rooms.store'), [
        ...roomPayload(),
        'image' => UploadedFile::fake()->image('room.jpg')->size(5121),
    ])->assertSessionHasErrors('image');

    expect(Room::where('room_number', '101')->exists())->toBeFalse();
});

test('a room can be created without an image and exposes uploaded image URLs', function () {
    Storage::fake('public');
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->post(route('rooms.store'), roomPayload())->assertRedirect();
    $roomWithoutImage = Room::where('room_number', '101')->firstOrFail();

    expect($roomWithoutImage->image_path)->toBeNull()
        ->and($roomWithoutImage->image_url)->toBeNull();

    $this->post(route('rooms.store'), [
        ...roomPayload(),
        'room_number' => '102',
        'image' => UploadedFile::fake()->image('room.jpg'),
    ])->assertRedirect();

    $roomWithImage = Room::where('room_number', '102')->firstOrFail();

    expect($roomWithImage->image_path)->toStartWith('rooms/')
        ->and($roomWithImage->image_url)->toBe(Storage::disk('public')->url($roomWithImage->image_path));

    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]))
        ->get(route('rooms.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('rooms.data.1.id', $roomWithImage->id)
            ->where('rooms.data.1.image_url', $roomWithImage->image_url));
});

test('room image URLs are same-origin public storage paths', function () {
    Storage::fake('public');
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $room = Room::factory()->create([
        'image_path' => 'rooms/room-101.jpg',
    ]);

    Storage::disk('public')->put($room->image_path, 'image content');

    $this->get(route('rooms.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('rooms.data.0.image_url', '/storage/rooms/room-101.jpg'));
});

test('admin can create a room', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->post(route('rooms.store'), roomPayload())->assertRedirect();
    expect(Room::where('room_number', '101')->exists())->toBeTrue();
});

test('duplicate room numbers are rejected', function () {
    Room::factory()->create(['room_number' => '101']);
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->post(route('rooms.store'), roomPayload())
        ->assertSessionHasErrors('room_number');
});

test('invalid capacity and negative price are rejected', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->post(route('rooms.store'), [
        ...roomPayload(),
        'capacity' => 0,
        'price_per_night' => -1,
    ])->assertSessionHasErrors(['capacity', 'price_per_night']);
});

test('super admin and admin can update and deactivate a room', function (UserRole $role) {
    $room = Room::factory()->create();
    $this->actingAs(User::factory()->create(['role' => $role]));

    $this->patch(route('rooms.update', $room), [
        ...roomPayload(),
        'room_number' => '202',
        'status' => RoomStatus::Maintenance->value,
        'is_active' => false,
    ])->assertRedirect();

    expect($room->fresh()->room_type)->toBe(RoomType::Single)
        ->and($room->fresh()->status)->toBe(RoomStatus::Maintenance)
        ->and($room->fresh()->is_active)->toBeFalse();
})->with([UserRole::SuperAdmin, UserRole::Admin]);

test('room status is stored and cast to the enum', function () {
    $room = Room::factory()->create(['status' => RoomStatus::Cleaning]);

    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

test('an active stay cannot be made available through room management', function () {
    $room = Room::factory()->create(['status' => RoomStatus::Occupied]);
    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]))
        ->patch(route('rooms.update', $room), [
            ...roomPayload(),
            'room_number' => $room->room_number,
            'status' => RoomStatus::Available->value,
        ])
        ->assertSessionHasErrors('status');

    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
});

test('a room cannot be marked occupied without an active stay', function () {
    $room = Room::factory()->create(['status' => RoomStatus::Available]);

    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]))
        ->patch(route('rooms.update', $room), [
            ...roomPayload(),
            'room_number' => $room->room_number,
            'status' => RoomStatus::Occupied->value,
        ])
        ->assertSessionHasErrors('status');

    expect($room->fresh()->status)->toBe(RoomStatus::Available);
});

test('a new room cannot be created as occupied', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]))
        ->post(route('rooms.store'), [
            ...roomPayload(),
            'status' => RoomStatus::Occupied->value,
        ])
        ->assertSessionHasErrors('status');

    expect(Room::where('room_number', '101')->exists())->toBeFalse();
});

function roomPayload(): array
{
    return [
        'room_number' => '101',
        'room_type' => RoomType::Single->value,
        'floor' => 1,
        'capacity' => 1,
        'price_per_night' => '99.00',
        'status' => RoomStatus::Available->value,
        'description' => 'A bright room near the lobby.',
        'is_active' => true,
    ];
}
