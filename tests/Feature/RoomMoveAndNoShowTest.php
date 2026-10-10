<?php

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomMove;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\RoomAvailabilityService;
use App\UserRole;
use Carbon\Carbon;

// ──────────────────────────────────────────────
// PART 1 — NO-SHOW TESTS (1 - 10)
// ──────────────────────────────────────────────

test('1. authorized staff can mark eligible reservation as No Show', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
    ]);

    $response = $this->actingAs($admin)->patch(route('reservations.no-show', $reservation));

    $response->assertRedirect(route('reservations.show', $reservation));
    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::NoShow);
});

test('2. reservation status changes correctly with timestamp and staff attribution', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Pending,
    ]);

    $this->actingAs($admin)->patch(route('reservations.no-show', $reservation));

    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::NoShow)
        ->and($reservation->no_show_at)->not->toBeNull()
        ->and($reservation->no_show_by_user_id)->toBe($admin->id)
        ->and($reservation->noShowBy->id)->toBe($admin->id);
});

test('3. room is released appropriately for future availability after no-show', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $checkIn = Carbon::today()->addDays(5)->toDateString();
    $checkOut = Carbon::today()->addDays(7)->toDateString();

    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
        'status' => ReservationStatus::Confirmed,
    ]);

    $availabilityService = app(RoomAvailabilityService::class);

    // Prior to no-show, room should NOT be available for the overlapping dates
    expect($availabilityService->availableRooms($checkIn, $checkOut)->contains('id', $room->id))->toBeFalse();

    // Mark No-Show
    $this->actingAs($admin)->patch(route('reservations.no-show', $reservation));

    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::NoShow);

    // After no-show, room MUST be available for those same dates
    expect($availabilityService->availableRooms($checkIn, $checkOut)->contains('id', $room->id))->toBeTrue();
});

test('4. historical reservation remains accessible after being marked as no-show', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->actingAs($admin)->patch(route('reservations.no-show', $reservation));

    $this->actingAs($admin)
        ->get(route('reservations.show', $reservation))
        ->assertOk()
        ->assertSee($reservation->reservation_number);

    $this->actingAs($admin)
        ->get(route('reservations.index'))
        ->assertOk()
        ->assertSee($reservation->reservation_number);
});

test('5. existing payment records remain intact when reservation is marked no-show', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'total_amount' => 5000.00,
    ]);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 2500.00,
        'payment_method' => PaymentMethod::BankTransfer,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)->patch(route('reservations.no-show', $reservation));

    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::NoShow);

    // Payment record must remain unchanged
    $payment->refresh();
    expect($payment->status)->toBe(PaymentStatus::Paid)
        ->and((float) $payment->amount)->toBe(2500.00)
        ->and($reservation->payments()->count())->toBe(1);
});

test('6. unauthorized staff without permission cannot mark No Show', function () {
    // Regular user without admin or receptionist role
    $housekeepingUser = User::factory()->create(['role' => UserRole::Housekeeping]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
    ]);

    $response = $this->actingAs($housekeepingUser)
        ->patch(route('reservations.no-show', $reservation));

    $response->assertForbidden();
    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::Confirmed);
});

test('7. cannot mark an already checked-in reservation as No Show', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'checked_in_at' => Carbon::now(),
    ]);

    $response = $this->actingAs($admin)
        ->patch(route('reservations.no-show', $reservation));

    $response->assertSessionHasErrors('no_show');
    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::CheckedIn);
});

test('8. cannot mark an already checked-out reservation as No Show', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedOut,
        'checked_out_at' => Carbon::now(),
    ]);

    $response = $this->actingAs($admin)
        ->patch(route('reservations.no-show', $reservation));

    $response->assertSessionHasErrors('no_show');
    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::CheckedOut);
});

test('9. cannot mark an already No Show reservation again', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::NoShow,
        'no_show_at' => Carbon::now()->subHour(),
        'no_show_by_user_id' => $admin->id,
    ]);

    $response = $this->actingAs($admin)
        ->patch(route('reservations.no-show', $reservation));

    $response->assertSessionHasErrors('no_show');
    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::NoShow);
});

test('10. customer cannot invoke staff no-show action', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $reservation = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
    ]);

    $response = $this->actingAs($customer)
        ->patch(route('reservations.no-show', $reservation));

    $response->assertForbidden();
    $reservation->refresh();
    expect($reservation->status)->toBe(ReservationStatus::Confirmed);
});

// ──────────────────────────────────────────────
// PART 2 — ROOM MOVE / TRANSFER TESTS (11 - 25)
// ──────────────────────────────────────────────

test('11. authorized staff can move an eligible in-house reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied, 'room_number' => '101']);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'room_number' => '102', 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Guest requested higher floor',
        'notes' => 'Moved guest baggage successfully',
    ]);

    $response->assertRedirect(route('reservations.show', $reservation));
});

test('12. reservation room changes upon successful move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'AC issue in old room',
    ]);

    $reservation->refresh();
    expect($reservation->room_id)->toBe($newRoom->id);
});

test('13. old room transitions to Cleaning state upon move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Room change',
    ]);

    $oldRoom->refresh();
    expect($oldRoom->status)->toBe(RoomStatus::Cleaning);
});

test('14. destination room becomes Occupied upon move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Room change',
    ]);

    $newRoom->refresh();
    expect($newRoom->status)->toBe(RoomStatus::Occupied);
});

test('15. room move history is created in room_moves table', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Noise complaint from street',
        'notes' => 'Provided quiet courtyard facing room',
    ]);

    expect(RoomMove::count())->toBe(1);

    $move = RoomMove::first();
    expect($move->reservation_id)->toBe($reservation->id)
        ->and($move->from_room_id)->toBe($oldRoom->id)
        ->and($move->to_room_id)->toBe($newRoom->id);
});

test('16. staff user attribution is recorded on room move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Courtesy upgrade',
    ]);

    $move = RoomMove::first();
    expect($move->user_id)->toBe($admin->id)
        ->and($move->user->name)->toBe($admin->name);
});

test('17. reason and notes are recorded on room move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Plumbing leak in bathroom',
        'notes' => 'Maintenance team dispatched to repair Room '.$oldRoom->room_number,
    ]);

    $move = RoomMove::first();
    expect($move->reason)->toBe('Plumbing leak in bathroom')
        ->and($move->notes)->toBe('Maintenance team dispatched to repair Room '.$oldRoom->room_number);
});

test('18. cannot move to the same room', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $room = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $room->id,
        'reason' => 'Same room test',
    ]);

    $response->assertSessionHasErrors('to_room_id');
    expect(RoomMove::count())->toBe(0);
});

test('19. cannot move to occupied room', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $occupiedRoom = Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $occupiedRoom->id,
        'reason' => 'Move attempt to occupied',
    ]);

    $response->assertSessionHasErrors('to_room_id');
    expect(RoomMove::count())->toBe(0);
    $reservation->refresh();
    expect($reservation->room_id)->toBe($oldRoom->id);
});

test('20. cannot move to maintenance room', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $maintenanceRoom = Room::factory()->create(['status' => RoomStatus::Maintenance, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $maintenanceRoom->id,
        'reason' => 'Move attempt to maintenance',
    ]);

    $response->assertSessionHasErrors('to_room_id');
    expect(RoomMove::count())->toBe(0);
});

test('21. cannot move to inactive room', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $inactiveRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => false]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $inactiveRoom->id,
        'reason' => 'Move attempt to inactive',
    ]);

    $response->assertSessionHasErrors('to_room_id');
    expect(RoomMove::count())->toBe(0);
});

test('22. cannot move to a room with conflicting reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $destinationRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $checkIn = Carbon::today()->toDateString();
    $checkOut = Carbon::today()->addDays(4)->toDateString();

    $currentReservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
    ]);

    // Another reservation already exists on destination room overlapping dates
    Reservation::factory()->create([
        'room_id' => $destinationRoom->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => Carbon::today()->addDay()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(3)->toDateString(),
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $currentReservation), [
        'to_room_id' => $destinationRoom->id,
        'reason' => 'Move attempt with conflict',
    ]);

    $response->assertSessionHasErrors('to_room_id');
    expect(RoomMove::count())->toBe(0);
    $currentReservation->refresh();
    expect($currentReservation->room_id)->toBe($oldRoom->id);
});

test('23. unauthorized users cannot move rooms', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $response = $this->actingAs($customer)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Unauthorized move',
    ]);

    $response->assertForbidden();
    expect(RoomMove::count())->toBe(0);
});

test('24. cannot move non checked-in reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Available]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Move confirmed reservation',
    ]);

    $response->assertSessionHasErrors('room_move');
    expect(RoomMove::count())->toBe(0);
});

test('25. failed move rolls back all related state changes', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $invalidRoom = Room::factory()->create(['status' => RoomStatus::Cleaning, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $response = $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $invalidRoom->id,
        'reason' => 'Move attempt to cleaning room',
    ]);

    $response->assertSessionHasErrors('to_room_id');

    // Confirm state has not changed
    $reservation->refresh();
    $oldRoom->refresh();
    $invalidRoom->refresh();

    expect($reservation->room_id)->toBe($oldRoom->id)
        ->and($oldRoom->status)->toBe(RoomStatus::Occupied)
        ->and($invalidRoom->status)->toBe(RoomStatus::Cleaning)
        ->and(RoomMove::count())->toBe(0);
});

// ──────────────────────────────────────────────
// PART 3 — FOLIO INTEGRITY TESTS (26 - 29)
// ──────────────────────────────────────────────

test('26. room move does not create duplicate accommodation charges', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied, 'price_per_night' => 1500]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'price_per_night' => 2500, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'price_per_night' => 1500,
        'number_of_nights' => 3,
        'total_amount' => 4500,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(3)->toDateString(),
    ]);

    // Initial charge exists (created via model event)
    expect($reservation->charges()->where('charge_category', FolioChargeCategory::Room)->count())->toBe(1);

    // Perform room move
    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Upgrade to suite',
    ]);

    $reservation->refresh();
    // Accommodation charges count must still be exactly 1, not duplicated
    expect($reservation->charges()->where('charge_category', FolioChargeCategory::Room)->count())->toBe(1);
});

test('27. existing incidental charges remain intact after room move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    // Post mini-bar charge
    $reservation->charges()->create([
        'charge_category' => FolioChargeCategory::Minibar,
        'description' => 'Mini-bar wine',
        'quantity' => 1,
        'unit_price' => 750,
        'total_amount' => 750,
        'charge_date' => Carbon::now(),
        'created_by_user_id' => $admin->id,
        'status' => FolioChargeStatus::Active,
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Guest moved',
    ]);

    $reservation->refresh();
    expect($reservation->charges()->where('charge_category', FolioChargeCategory::Minibar)->count())->toBe(1)
        ->and((float) $reservation->charges()->where('charge_category', FolioChargeCategory::Minibar)->first()->total_amount)->toBe(750.00);
});

test('28. existing payments remain intact after room move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 3000,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 1500,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Guest room transfer',
    ]);

    $reservation->refresh();
    $payment->refresh();
    expect($payment->status)->toBe(PaymentStatus::Paid)
        ->and((float) $payment->amount)->toBe(1500.00)
        ->and($reservation->payments()->count())->toBe(1);
});

test('29. remaining balance remains financially consistent after room move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'price_per_night' => 2000,
        'number_of_nights' => 2,
        'total_amount' => 4000,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 1000,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => Carbon::today()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $balanceBefore = $reservation->remaining_balance;
    expect($balanceBefore)->toBe(3000.0);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Transfer room',
    ]);

    $reservation->refresh();
    expect($reservation->remaining_balance)->toBe(3000.0);
});

// ──────────────────────────────────────────────
// PART 4 — HOUSEKEEPING STATE INTEGRITY (30)
// ──────────────────────────────────────────────

test('30. old room does not incorrectly become Available after room move', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $oldRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $reservation = Reservation::factory()->create([
        'room_id' => $oldRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => Carbon::today()->toDateString(),
        'check_out_date' => Carbon::today()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('reservations.move-room', $reservation), [
        'to_room_id' => $newRoom->id,
        'reason' => 'Room transfer',
    ]);

    $oldRoom->refresh();
    // Old room must be Cleaning, never Available
    expect($oldRoom->status)->toBe(RoomStatus::Cleaning)
        ->and($oldRoom->status)->not->toBe(RoomStatus::Available);
});
