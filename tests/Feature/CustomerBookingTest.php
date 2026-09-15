<?php

use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('customer can access the booking page and customer reservations', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    Room::factory()->create(['status' => RoomStatus::Maintenance]);
    Room::factory()->create(['status' => RoomStatus::Available]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('booking/create')
            ->has('rooms', 1)
            ->where('rooms.0.image_url', null)
            ->has('paymentMethods'));

    $this->get(route('customer.reservations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('booking/index'));
});

test('customer booking receives the selected room image', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create([
        'status' => RoomStatus::Available,
        'image_path' => 'rooms/suite.jpg',
    ]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('booking/create')
            ->where('rooms.0.id', $room->id)
            ->where('rooms.0.image_url', Storage::disk('public')->url('rooms/suite.jpg')));
});

test('customer booking preserves the room selected from rooms', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create([
        'room_number' => '205',
        'status' => RoomStatus::Available,
    ]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create', [
            'room_id' => $room->id,
            'check_in_date' => now()->toDateString(),
            'check_out_date' => now()->addDay()->toDateString(),
        ]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('booking/create')
            ->where('selectedRoomId', $room->id)
            ->where('rooms.0.room_number', '205'));
});

test('customer booking rejects a nonexistent or inactive selected room', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $inactiveRoom = Room::factory()->create([
        'room_number' => '103',
        'is_active' => false,
        'status' => RoomStatus::Available,
    ]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create', ['room_id' => 999999]))
        ->assertSessionHasErrors('room_id');

    $this->get(route('customer.booking.create', ['room_id' => $inactiveRoom->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('selectedRoomId', null)
            ->where('selectionError', 'The selected room is no longer available for the selected dates.')
            ->where('rooms', fn ($rooms) => $rooms->pluck('id')->doesntContain($inactiveRoom->id)));
});

test('customer booking shows a clear error for a room that became unavailable', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available]);

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => '2026-09-20',
        'check_out_date' => '2026-09-22',
    ]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create', [
            'room_id' => $room->id,
            'check_in_date' => '2026-09-20',
            'check_out_date' => '2026-09-22',
        ]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('selectedRoomId', null)
            ->where('selectionError', 'The selected room is no longer available for the selected dates.'));

    expect(Reservation::where('customer_id', $customer->id)->exists())->toBeFalse();
});

test('customer booking uses the database room ID rather than the room number', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create([
        'id' => 7,
        'room_number' => '103',
        'status' => RoomStatus::Available,
    ]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create', ['room_id' => $room->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('selectedRoomId', 7)
            ->where('rooms.0.id', 7)
            ->where('rooms.0.room_number', '103'));
});

test('customer booking creates an owned confirmed reservation and payment without occupying the room', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $otherCustomer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'price_per_night' => 2000]);

    $response = $this->actingAs($customer)->post(route('customer.booking.store'), [
        ...customerBookingPayload($room),
        'customer_id' => $otherCustomer->id,
        'total_amount' => 1,
    ]);

    $reservation = Reservation::firstOrFail();

    $response->assertRedirect(route('customer.reservations.show', $reservation));
    expect($reservation->customer_id)->toBe($customer->id)
        ->and($reservation->status)->toBe(ReservationStatus::Confirmed)
        ->and($reservation->reservation_number)->toMatch('/^RES-\d{5}$/')
        ->and($reservation->number_of_nights)->toBe(3)
        ->and((float) $reservation->total_amount)->toBe(6000.0)
        ->and($room->fresh()->status)->toBe(RoomStatus::Available);

    $this->assertDatabaseHas('payments', [
        'reservation_id' => $reservation->id,
        'amount' => '6000.00',
        'payment_method' => PaymentMethod::Card->value,
    ]);
});

test('customer can only view their own reservations', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $otherCustomer = User::factory()->create(['role' => UserRole::Customer]);
    $owned = Reservation::factory()->create(['customer_id' => $customer->id]);
    $other = Reservation::factory()->create(['customer_id' => $otherCustomer->id]);

    $this->actingAs($customer)
        ->get(route('customer.reservations.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('reservations.data', 1)
            ->where('reservations.data.0.id', $owned->id));

    $this->get(route('customer.reservations.show', $owned))->assertOk();
    $this->get(route('customer.reservations.show', $other))->assertNotFound();
});

test('customer cannot use administrative endpoints', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($customer);

    $this->get(route('rooms.create'))->assertForbidden();
    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('payments.index'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('staff.index'))->assertForbidden();
});

test('customer booking rejects unavailable rooms and overlapping active reservations', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available]);
    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-18',
    ]);

    $this->actingAs($customer)
        ->post(route('customer.booking.store'), customerBookingPayload($room, [
            'check_in_date' => '2026-09-16',
            'check_out_date' => '2026-09-17',
        ]))
        ->assertSessionHasErrors('room_id');

    $room->update(['status' => RoomStatus::Maintenance]);

    $this->post(route('customer.booking.store'), customerBookingPayload($room))
        ->assertSessionHasErrors('room_id');
});

test('cancelled and checked-out reservations do not block a future customer booking', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available]);

    foreach ([ReservationStatus::Cancelled, ReservationStatus::CheckedOut] as $status) {
        Reservation::factory()->create([
            'room_id' => $room->id,
            'status' => $status,
            'check_in_date' => '2026-09-15',
            'check_out_date' => '2026-09-18',
        ]);
    }

    $this->actingAs($customer)
        ->post(route('customer.booking.store'), customerBookingPayload($room))
        ->assertRedirect();

    expect(Reservation::where('customer_id', $customer->id)->exists())->toBeTrue();
});

function customerBookingPayload(Room $room, array $overrides = []): array
{
    return array_merge([
        'room_id' => $room->id,
        'check_in_date' => '2026-09-15',
        'check_out_date' => '2026-09-18',
        'adults' => 2,
        'children' => 0,
        'guest_first_name' => 'Ada',
        'guest_last_name' => 'Lovelace',
        'guest_email' => 'ada@example.test',
        'payment_method' => PaymentMethod::Card->value,
    ], $overrides);
}
