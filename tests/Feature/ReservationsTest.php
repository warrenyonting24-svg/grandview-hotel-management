<?php

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('administrator and reservation staff can view reservations while customer receives 403', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]))
        ->get(route('reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/index')
            ->where('canManage', true));

    $this->actingAs(User::factory()->create(['role' => UserRole::ReservationStaff]))
        ->get(route('reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/index')
            ->where('canManage', true));

    $reservation = Reservation::factory()->create();
    $this->actingAs(User::factory()->create(['role' => UserRole::Customer]));
    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('reservations.show', $reservation))->assertForbidden();
    $this->get(route('reservations.create'))->assertForbidden();
    $this->patch(route('reservations.approve', $reservation))->assertForbidden();
    $this->patch(route('reservations.cancel', $reservation))->assertForbidden();
});

test('reservation details page renders cleanly with room image and payment data', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Administrator]));
    $room = Room::factory()->create(['image_path' => 'rooms/deluxe.webp']);
    $reservation = Reservation::factory()->create(['room_id' => $room->id]);

    $this->get(route('reservations.show', $reservation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reservations/show')
            ->where('reservation.id', $reservation->id)
            ->where('reservation.room.image_url', Storage::disk('public')->url('rooms/deluxe.webp')));
});

test('administrator and reservation staff can create a reservation with automatic price calculation', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::ReservationStaff]));
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true, 'price_per_night' => 2000, 'capacity' => 4]);

    $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => now()->addDays(10)->toDateString(),
        'check_out_date' => now()->addDays(13)->toDateString(),
        'adults' => 2,
        'children' => 0,
    ])->assertRedirect(route('reservations.index'));

    $this->assertDatabaseHas('reservations', [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'number_of_nights' => 3,
        'price_per_night' => 2000,
        'total_amount' => 6000,
        'status' => ReservationStatus::Confirmed->value,
    ]);

    expect($room->fresh()->status)->toBe(RoomStatus::Available);
});

test('staff can approve a pending reservation and cancel an active reservation', function () {
    $staff = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $pending = Reservation::factory()->create(['status' => ReservationStatus::Pending]);

    $this->actingAs($staff)
        ->patch(route('reservations.approve', $pending))
        ->assertRedirect();

    expect($pending->fresh()->status)->toBe(ReservationStatus::Confirmed);

    $this->actingAs($staff)
        ->patch(route('reservations.cancel', $pending))
        ->assertRedirect();

    expect($pending->fresh()->status)->toBe(ReservationStatus::Cancelled);
});

test('overlapping reservation creation is blocked', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $guest = Guest::factory()->create(['is_active' => true]);
    $room = Room::factory()->create(['is_active' => true, 'status' => RoomStatus::Available]);

    $checkIn = now()->addDays(5)->toDateString();
    $checkOut = now()->addDays(8)->toDateString();

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
    ]);

    $this->actingAs($admin)
        ->post(route('reservations.store'), [
            'guest_id' => $guest->id,
            'room_id' => $room->id,
            'check_in_date' => now()->addDays(6)->toDateString(),
            'check_out_date' => now()->addDays(7)->toDateString(),
            'adults' => 1,
            'children' => 0,
        ])
        ->assertSessionHasErrors('room_id');
});

test('staff can update an existing reservation dates and room', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $roomA = Room::factory()->create(['is_active' => true, 'price_per_night' => 2000, 'capacity' => 4]);
    $roomB = Room::factory()->create(['is_active' => true, 'price_per_night' => 3500, 'capacity' => 4]);
    $reservation = Reservation::factory()->create([
        'room_id' => $roomA->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(5)->toDateString(),
        'check_out_date' => now()->addDays(7)->toDateString(),
    ]);

    $this->actingAs($admin)
        ->patch(route('reservations.update', $reservation), [
            'guest_id' => $reservation->guest_id,
            'room_id' => $roomB->id,
            'check_in_date' => now()->addDays(10)->toDateString(),
            'check_out_date' => now()->addDays(12)->toDateString(),
            'adults' => 2,
            'children' => 0,
            'status' => ReservationStatus::Confirmed->value,
        ])
        ->assertRedirect(route('reservations.index'));

    expect($reservation->fresh()->room_id)->toBe($roomB->id)
        ->and((float) $reservation->fresh()->total_amount)->toBe(7000.0);
});
