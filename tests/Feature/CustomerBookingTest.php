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
            ->has('availableRooms', 1)
            ->where('availableRooms.0.image_url', null)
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
            ->where('availableRooms.0.id', $room->id)
            ->where('availableRooms.0.image_url', Storage::disk('public')->url('rooms/suite.jpg')));
});

test('customer booking preserves the room selected from query parameters', function () {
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
            ->where('availableRooms.0.room_number', '205'));
});

test('customer booking excludes inactive and maintenance rooms', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $inactiveRoom = Room::factory()->create([
        'room_number' => '103',
        'is_active' => false,
        'status' => RoomStatus::Available,
    ]);
    $maintenanceRoom = Room::factory()->create([
        'room_number' => '104',
        'is_active' => true,
        'status' => RoomStatus::Maintenance,
    ]);
    $availableRoom = Room::factory()->create([
        'room_number' => '105',
        'is_active' => true,
        'status' => RoomStatus::Available,
    ]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('availableRooms', 1)
            ->where('availableRooms.0.id', $availableRoom->id)
            ->where('availableRooms', fn ($rooms) => $rooms->pluck('id')->doesntContain($inactiveRoom->id)
                && $rooms->pluck('id')->doesntContain($maintenanceRoom->id)));
});

test('customer booking creates an owned pending reservation and payment without occupying the room', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $otherCustomer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'price_per_night' => 2000, 'capacity' => 4]);

    $response = $this->actingAs($customer)->post(route('customer.booking.store'), [
        ...customerBookingPayload($room),
        'customer_id' => $otherCustomer->id,
        'total_amount' => 1,
    ]);

    $reservation = Reservation::firstOrFail();

    $response->assertRedirect(route('customer.reservations.show', $reservation));
    expect($reservation->customer_id)->toBe($customer->id)
        ->and($reservation->status)->toBe(ReservationStatus::Pending)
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
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'capacity' => 4]);
    $checkIn = now()->addDays(5)->toDateString();
    $checkOut = now()->addDays(8)->toDateString();

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
    ]);

    $this->actingAs($customer)
        ->post(route('customer.booking.store'), customerBookingPayload($room, [
            'check_in_date' => now()->addDays(6)->toDateString(),
            'check_out_date' => now()->addDays(7)->toDateString(),
        ]))
        ->assertSessionHasErrors('room_id');

    $room->update(['status' => RoomStatus::Maintenance]);

    $this->post(route('customer.booking.store'), customerBookingPayload($room))
        ->assertSessionHasErrors('room_id');
});

test('cancelled and completed reservations do not block a future customer booking', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'capacity' => 4]);
    $checkIn = now()->addDays(5)->toDateString();
    $checkOut = now()->addDays(8)->toDateString();

    foreach ([ReservationStatus::Cancelled, ReservationStatus::Completed] as $status) {
        Reservation::factory()->create([
            'room_id' => $room->id,
            'status' => $status,
            'check_in_date' => $checkIn,
            'check_out_date' => $checkOut,
        ]);
    }

    $this->actingAs($customer)
        ->post(route('customer.booking.store'), customerBookingPayload($room))
        ->assertRedirect();

    expect(Reservation::where('customer_id', $customer->id)->exists())->toBeTrue();
});

test('customer cannot force status to confirmed via booking request payload', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'capacity' => 4]);

    $this->actingAs($customer)
        ->post(route('customer.booking.store'), [
            ...customerBookingPayload($room),
            'status' => ReservationStatus::Confirmed->value,
        ]);

    $reservation = Reservation::firstOrFail();
    expect($reservation->status)->toBe(ReservationStatus::Pending);
});

test('pending customer reservation blocks overlapping bookings for the same room', function () {
    $customer1 = User::factory()->create(['role' => UserRole::Customer]);
    $customer2 = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'capacity' => 4]);

    $this->actingAs($customer1)
        ->post(route('customer.booking.store'), customerBookingPayload($room));

    expect(Reservation::count())->toBe(1);
    expect(Reservation::first()->status)->toBe(ReservationStatus::Pending);

    $this->actingAs($customer2)
        ->post(route('customer.booking.store'), customerBookingPayload($room))
        ->assertSessionHasErrors('room_id');
});

test('customer cannot approve a reservation', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Pending]);

    $this->actingAs($customer)
        ->patch(route('reservations.approve', $reservation))
        ->assertForbidden();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Pending);
});

test('changing dates refreshes room availability correctly', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create([
        'room_number' => '301',
        'status' => RoomStatus::Available,
    ]);

    $busyStart = now()->addDays(5)->toDateString();
    $busyEnd = now()->addDays(8)->toDateString();

    Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $busyStart,
        'check_out_date' => $busyEnd,
    ]);

    $this->actingAs($customer)
        ->get(route('customer.booking.create', [
            'check_in_date' => $busyStart,
            'check_out_date' => $busyEnd,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('availableRooms', fn ($rooms) => $rooms->pluck('id')->doesntContain($room->id)));

    $freeStart = now()->addDays(10)->toDateString();
    $freeEnd = now()->addDays(12)->toDateString();

    $this->actingAs($customer)
        ->get(route('customer.booking.create', [
            'check_in_date' => $freeStart,
            'check_out_date' => $freeEnd,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('availableRooms', fn ($rooms) => $rooms->pluck('id')->contains($room->id)));
});

test('customer booking portal is restricted to customer role', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);

    $this->actingAs($user)
        ->get(route('customer.booking.create'))
        ->assertForbidden();
})->with([
    UserRole::Administrator,
    UserRole::ReservationStaff,
]);

function customerBookingPayload(Room $room, array $overrides = []): array
{
    $checkIn = now()->addDays(5)->toDateString();
    $checkOut = now()->addDays(8)->toDateString();

    return array_merge([
        'room_id' => $room->id,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
        'adults' => 2,
        'children' => 0,
        'guest_first_name' => 'Ada',
        'guest_last_name' => 'Lovelace',
        'guest_email' => 'ada@example.test',
        'payment_method' => PaymentMethod::Card->value,
        'reference_number' => 'REF-TEST-001',
    ], $overrides);
}
