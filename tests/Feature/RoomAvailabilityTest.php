<?php

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\RoomAvailabilityService;
use App\UserRole;

beforeEach(function () {
    $this->availabilityService = app(RoomAvailabilityService::class);
});

test('room with a current confirmed stay does not prevent future booking when dates do not overlap', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $guest = Guest::factory()->create(['is_active' => true]);

    $room = Room::factory()->create([
        'room_number' => '201',
        'status' => RoomStatus::Available,
        'is_active' => true,
        'price_per_night' => 2500,
        'capacity' => 4,
    ]);

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->subDay()->toDateString(),
        'check_out_date' => now()->addDay()->toDateString(),
    ]);

    $futureCheckIn = now()->addDays(5)->toDateString();
    $futureCheckOut = now()->addDays(8)->toDateString();

    $availableRooms = $this->availabilityService->availableRooms($futureCheckIn, $futureCheckOut);
    expect($availableRooms->pluck('id'))->toContain($room->id);

    $this->actingAs($admin)
        ->post(route('reservations.store'), [
            'guest_id' => $guest->id,
            'room_id' => $room->id,
            'check_in_date' => $futureCheckIn,
            'check_out_date' => $futureCheckOut,
            'adults' => 2,
            'amount_paid' => 0,
        ])
        ->assertRedirect(route('reservations.index'))
        ->assertSessionHasNoErrors();

    expect(Reservation::where('room_id', $room->id)->count())->toBe(2);
});

test('overlapping active reservation blocks room availability', function () {
    $room = Room::factory()->create([
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(5)->toDateString(),
        'check_out_date' => now()->addDays(10)->toDateString(),
    ]);

    $available = $this->availabilityService->availableRooms(
        now()->addDays(7)->toDateString(),
        now()->addDays(12)->toDateString(),
    );
    expect($available->pluck('id'))->not->toContain($room->id);
});

test('non-overlapping reservation allows room availability', function () {
    $room = Room::factory()->create([
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(2)->toDateString(),
        'check_out_date' => now()->addDays(5)->toDateString(),
    ]);

    $available = $this->availabilityService->availableRooms(
        now()->addDays(5)->toDateString(),
        now()->addDays(8)->toDateString(),
    );
    expect($available->pluck('id'))->toContain($room->id);
});

test('cancelled and completed reservations do not block room availability', function () {
    $room = Room::factory()->create([
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);

    $datesIn = now()->addDays(3)->toDateString();
    $datesOut = now()->addDays(6)->toDateString();

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Cancelled,
        'check_in_date' => $datesIn,
        'check_out_date' => $datesOut,
    ]);

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Completed,
        'check_in_date' => $datesIn,
        'check_out_date' => $datesOut,
    ]);

    $available = $this->availabilityService->availableRooms($datesIn, $datesOut);
    expect($available->pluck('id'))->toContain($room->id);
});

test('same-day check-in allows booking when room is available', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $guest = Guest::factory()->create(['is_active' => true]);

    $room = Room::factory()->create([
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);

    $today = now()->toDateString();
    $tomorrow = now()->addDay()->toDateString();

    $available = $this->availabilityService->availableRooms($today, $tomorrow);
    expect($available->pluck('id'))->toContain($room->id);

    $this->actingAs($admin)
        ->post(route('reservations.store'), [
            'guest_id' => $guest->id,
            'room_id' => $room->id,
            'check_in_date' => $today,
            'check_out_date' => $tomorrow,
            'adults' => 1,
            'amount_paid' => 0,
        ])
        ->assertSessionHasNoErrors();
});

test('maintenance room is excluded from availability', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $guest = Guest::factory()->create(['is_active' => true]);

    $room = Room::factory()->create([
        'status' => RoomStatus::Maintenance,
        'is_active' => true,
    ]);

    $futureIn = now()->addDays(10)->toDateString();
    $futureOut = now()->addDays(12)->toDateString();

    $available = $this->availabilityService->availableRooms($futureIn, $futureOut);
    expect($available->pluck('id'))->not->toContain($room->id);

    $this->actingAs($admin)
        ->post(route('reservations.store'), [
            'guest_id' => $guest->id,
            'room_id' => $room->id,
            'check_in_date' => $futureIn,
            'check_out_date' => $futureOut,
            'adults' => 1,
            'amount_paid' => 0,
        ])
        ->assertSessionHasErrors(['room_id']);
});
