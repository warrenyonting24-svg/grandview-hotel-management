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

test('administrator can view rooms', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->get(route('rooms.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('rooms/index'));
});

test('reservation staff can view rooms', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::ReservationStaff]));

    $this->get(route('rooms.index'))->assertOk();
});

test('staff room rows show current and nearest upcoming reservation context', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));
    $tomorrow = now()->addDay()->toDateString();

    $currentRoom = Room::factory()->create([
        'room_number' => '101',
        'status' => RoomStatus::Available,
    ]);
    $currentReservation = Reservation::factory()->create([
        'room_id' => $currentRoom->id,
        'status' => ReservationStatus::Confirmed,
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
        'status' => ReservationStatus::Completed,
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

test('customer cannot access admin rooms management route', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($customer)
        ->get(route('rooms.index'))
        ->assertForbidden();
});

test('non-administrators cannot create or edit rooms', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $room = Room::factory()->create();

    $this->actingAs($user);

    $this->get(route('rooms.create'))->assertForbidden();
    $this->post(route('rooms.store'), roomPayload())->assertForbidden();
    $this->get(route('rooms.edit', $room))->assertForbidden();
    $this->patch(route('rooms.update', $room), roomPayload())->assertForbidden();
})->with([
    UserRole::Customer,
    UserRole::ReservationStaff,
]);

test('administrator can create a room', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $response = $this->post(route('rooms.store'), roomPayload());

    $response->assertRedirect(route('rooms.index', absolute: false));
    $this->assertDatabaseHas('rooms', [
        'room_number' => '101',
        'room_type' => RoomType::Single->value,
        'status' => RoomStatus::Available->value,
    ]);
});

test('administrator can create and replace a room image', function () {
    Storage::fake('public');
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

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
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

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

test('duplicate room numbers are rejected', function () {
    Room::factory()->create(['room_number' => '101']);
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->post(route('rooms.store'), roomPayload())
        ->assertSessionHasErrors('room_number');
});

test('invalid capacity and negative price are rejected', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->post(route('rooms.store'), [
        ...roomPayload(),
        'capacity' => 0,
        'price_per_night' => -1,
    ])->assertSessionHasErrors(['capacity', 'price_per_night']);
});

test('administrator can update and deactivate a room', function () {
    $room = Room::factory()->create();
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));

    $this->patch(route('rooms.update', $room), [
        ...roomPayload(),
        'room_number' => '202',
        'status' => RoomStatus::Maintenance->value,
        'is_active' => false,
    ])->assertRedirect();

    expect($room->fresh()->room_type)->toBe(RoomType::Single)
        ->and($room->fresh()->status)->toBe(RoomStatus::Maintenance)
        ->and($room->fresh()->is_active)->toBeFalse();
});

test('room status is stored and cast to the enum', function () {
    $room = Room::factory()->create(['status' => RoomStatus::Maintenance]);

    expect($room->fresh()->status)->toBe(RoomStatus::Maintenance);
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
