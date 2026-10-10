<?php

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use App\Services\RoomAvailabilityService;
use App\UserRole;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// 1 & 2. Housekeeping page authorization & viewing
// ──────────────────────────────────────────────

test('unauthenticated user is redirected to login from housekeeping board', function () {
    $this->get(route('housekeeping.index'))
        ->assertRedirect(route('login'));
});

test('unauthorized customer cannot access housekeeping board', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $this->get(route('housekeeping.index'))
        ->assertForbidden();
});

test('super admin can view housekeeping board with rooms and metrics', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    Room::factory()->create(['room_number' => '101', 'status' => RoomStatus::Cleaning]);
    Room::factory()->create(['room_number' => '102', 'status' => RoomStatus::Available]);

    $this->get(route('housekeeping.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('housekeeping/index')
            ->has('rooms')
            ->has('metrics')
            ->where('metrics.cleaning', 1)
            ->where('metrics.available', 1)
            ->where('canManage', true));
});

test('admin can view housekeeping board', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('housekeeping.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('housekeeping/index')
            ->where('canManage', true));
});

// ──────────────────────────────────────────────
// 3 & 10. Unauthorized user / Crafted HTTP request cannot update housekeeping state
// ──────────────────────────────────────────────

test('unauthorized customer cannot update housekeeping state', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));

    $room = Room::factory()->create(['status' => RoomStatus::Cleaning]);

    $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ])->assertForbidden();

    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

test('unauthenticated crafted HTTP request cannot update room status', function () {
    $room = Room::factory()->create(['status' => RoomStatus::Cleaning]);

    $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ])->assertRedirect(route('login'));

    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

// ──────────────────────────────────────────────
// 4. Cleaning room can be completed through the valid workflow
// ──────────────────────────────────────────────

test('cleaning room can be completed and marked available', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '301',
        'status' => RoomStatus::Cleaning,
    ]);

    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ]);

    $response->assertSessionHasNoErrors();
    $response->assertRedirect();
    expect($room->fresh()->status)->toBe(RoomStatus::Available);
});

test('available room can be sent to cleaning for routine turnover', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '302',
        'status' => RoomStatus::Available,
    ]);

    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Cleaning->value,
    ]);

    $response->assertSessionHasNoErrors();
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

// ──────────────────────────────────────────────
// 5. Occupied room cannot be marked Available
// ──────────────────────────────────────────────

test('occupied room cannot be marked available through housekeeping', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '401',
        'status' => RoomStatus::Occupied,
    ]);

    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ]);

    $response->assertSessionHasErrors('status');
    expect($room->fresh()->status)->toBe(RoomStatus::Occupied);
});

test('room with active checked in guest cannot be modified by housekeeping', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '402',
        'status' => RoomStatus::Available, // Even if room status was inconsistent
    ]);

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Cleaning->value,
    ]);

    $response->assertSessionHasErrors('status');
    expect($room->fresh()->status)->toBe(RoomStatus::Available);
});

// ──────────────────────────────────────────────
// 6. Maintenance room cannot be returned to Available
// ──────────────────────────────────────────────

test('maintenance room cannot be returned to available through normal housekeeping', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '501',
        'status' => RoomStatus::Maintenance,
    ]);

    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ]);

    $response->assertSessionHasErrors('status');
    expect($room->fresh()->status)->toBe(RoomStatus::Maintenance);
});

// ──────────────────────────────────────────────
// 7. Invalid room-status transitions are rejected
// ──────────────────────────────────────────────

test('arbitrary target status cannot be set through housekeeping', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '601',
        'status' => RoomStatus::Cleaning,
    ]);

    // Attempting to set room directly to Occupied
    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Occupied->value,
    ]);
    $response->assertSessionHasErrors('status');
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);

    // Attempting to set room directly to Maintenance
    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Maintenance->value,
    ]);
    $response->assertSessionHasErrors('status');
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

test('reserved room cannot be marked available through housekeeping', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '602',
        'status' => RoomStatus::Reserved,
    ]);

    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ]);

    $response->assertSessionHasErrors('status');
    expect($room->fresh()->status)->toBe(RoomStatus::Reserved);
});

test('inactive room cannot be updated via housekeeping', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '603',
        'status' => RoomStatus::Cleaning,
        'is_active' => false,
    ]);

    $response = $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ]);

    $response->assertSessionHasErrors('status');
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
});

// ──────────────────────────────────────────────
// 8. Checkout-created Cleaning room appears in housekeeping workflow
// ──────────────────────────────────────────────

test('checkout-created cleaning room appears in housekeeping workflow with checkout context', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '701',
        'status' => RoomStatus::Occupied,
    ]);

    $guest = Guest::factory()->create([
        'first_name' => 'Alice',
        'last_name' => 'Wonderland',
    ]);

    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'guest_id' => $guest->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 5000,
    ]);

    // Check out with zero balance
    $this->patch(route('checkinout.checkout', $reservation), [
        'payment_amount' => 5000,
        'payment_method' => 'cash',
    ])->assertSessionHasNoErrors();

    // Verify room is now Cleaning
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);

    // Verify it appears in housekeeping board with checkout context
    $this->get(route('housekeeping.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('housekeeping/index')
            ->has('rooms', 1, fn (Assert $roomAssert) => $roomAssert
                ->where('room_number', '701')
                ->where('status', 'cleaning')
                ->where('last_checkout.guest_name', 'Alice Wonderland')
                ->where('last_checkout.reservation_number', $reservation->reservation_number)
                ->etc()
            )
        );
});

// ──────────────────────────────────────────────
// 9. Completing housekeeping makes room available for future reservation availability
// ──────────────────────────────────────────────

test('completing housekeeping makes room available for reservation availability', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin);

    $room = Room::factory()->create([
        'room_number' => '801',
        'status' => RoomStatus::Cleaning,
        'is_active' => true,
    ]);

    $service = app(RoomAvailabilityService::class);
    $today = Carbon::today()->toDateString();
    $tomorrow = Carbon::tomorrow()->toDateString();

    // Check in RoomAvailabilityService: availableRooms for same-day
    $availableRoomsBefore = $service->availableRooms($today, $tomorrow);
    expect($availableRoomsBefore->pluck('id')->contains($room->id))->toBeTrue();

    // Complete housekeeping
    $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ])->assertSessionHasNoErrors();

    expect($room->fresh()->status)->toBe(RoomStatus::Available);

    $availableRoomsAfter = $service->availableRooms($today, $tomorrow);
    expect($availableRoomsAfter->pluck('id')->contains($room->id))->toBeTrue();
});

// ──────────────────────────────────────────────
// Front desk check-in safety: Room in Cleaning cannot be checked into
// ──────────────────────────────────────────────

test('front desk cannot check in a reservation if the room is in cleaning status', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '802',
        'status' => RoomStatus::Cleaning,
    ]);

    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $response = $this->patch(route('checkinout.checkin', $reservation));

    $response->assertSessionHasErrors('reservation');
    expect($room->fresh()->status)->toBe(RoomStatus::Cleaning);
    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed);
});

test('front desk cannot check in a reservation if the room is in maintenance status', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '803',
        'status' => RoomStatus::Maintenance,
    ]);

    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $response = $this->patch(route('checkinout.checkin', $reservation));

    $response->assertSessionHasErrors('reservation');
    expect($room->fresh()->status)->toBe(RoomStatus::Maintenance);
    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed);
});

// ──────────────────────────────────────────────
// 11. Failed housekeeping update does not partially modify the room
// ──────────────────────────────────────────────

test('failed housekeeping update does not partially modify the room', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room = Room::factory()->create([
        'room_number' => '901',
        'status' => RoomStatus::Occupied,
    ]);

    $originalUpdatedAt = $room->updated_at;

    $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ]);

    $room->refresh();
    expect($room->status)->toBe(RoomStatus::Occupied);
    expect($room->updated_at->timestamp)->toBe($originalUpdatedAt->timestamp);
});

// ──────────────────────────────────────────────
// Filters functionality on housekeeping index
// ──────────────────────────────────────────────

test('housekeeping board filters by status, floor, and room type', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $room1 = Room::factory()->create([
        'room_number' => '201',
        'floor' => 2,
        'room_type' => RoomType::Deluxe,
        'status' => RoomStatus::Cleaning,
    ]);

    $room2 = Room::factory()->create([
        'room_number' => '301',
        'floor' => 3,
        'room_type' => RoomType::Suite,
        'status' => RoomStatus::Available,
    ]);

    // Filter by status=cleaning
    $this->get(route('housekeeping.index', ['status' => 'cleaning']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('rooms', 1)
            ->where('rooms.0.room_number', '201')
        );

    // Filter by floor=3
    $this->get(route('housekeeping.index', ['floor' => 3]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('rooms', 1)
            ->where('rooms.0.room_number', '301')
        );

    // Filter by room_type=deluxe
    $this->get(route('housekeeping.index', ['room_type' => 'deluxe']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('rooms', 1)
            ->where('rooms.0.room_number', '201')
        );
});
