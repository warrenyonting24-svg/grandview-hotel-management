<?php

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\GuestIdType;
use App\Models\FolioCharge;
use App\Models\Guest;
use App\Models\GuestMerge;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomMove;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\GuestService;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

// ──────────────────────────────────────────────
// GUEST ACCESS (1 - 3)
// ──────────────────────────────────────────────

test('1. authorized staff can view guest profile', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();

    $response = $this->actingAs($admin)->get(route('guests.show', $guest));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/show')
            ->has('guest')
            ->where('guest.id', $guest->id)
            ->has('stats')
            ->has('reservations.data')
            ->has('financials')
            ->where('canManage', true)
        );
});

test('2. unauthorized staff cannot view guest profile', function () {
    $guest = Guest::factory()->create();

    $housekeeper = User::factory()->create(['role' => UserRole::Housekeeping]);
    $this->actingAs($housekeeper)
        ->get(route('guests.show', $guest))
        ->assertForbidden();

    $maintenance = User::factory()->create(['role' => UserRole::Maintenance]);
    $this->actingAs($maintenance)
        ->get(route('guests.show', $guest))
        ->assertForbidden();

    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $this->actingAs($customer)
        ->get(route('guests.show', $guest))
        ->assertForbidden();
});

test('3. unauthenticated users cannot view guest profile', function () {
    $guest = Guest::factory()->create();

    $this->get(route('guests.show', $guest))
        ->assertRedirect(route('login'));
});

// ──────────────────────────────────────────────
// GUEST SEARCH (4 - 9)
// ──────────────────────────────────────────────

test('4. search by name returns matching guests', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $target = Guest::factory()->create(['first_name' => 'Alexander', 'last_name' => 'Hamilton']);
    $other = Guest::factory()->create(['first_name' => 'George', 'last_name' => 'Washington']);

    $response = $this->actingAs($admin)->get(route('guests.index', ['search' => 'Hamilton']));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/index')
            ->where('guests.data.0.id', $target->id)
            ->where('guests.total', 1)
        );
});

test('5. search by email returns matching guests', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $target = Guest::factory()->create(['email' => 'alexander.hamilton@example.com']);
    $other = Guest::factory()->create(['email' => 'george.washington@example.com']);

    $response = $this->actingAs($admin)->get(route('guests.index', ['search' => 'alexander.hamilton@example.com']));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('guests.data.0.id', $target->id)
            ->where('guests.total', 1)
        );
});

test('6. search by phone returns matching guests', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $target = Guest::factory()->create(['phone' => '+1-555-839-2041']);
    $other = Guest::factory()->create(['phone' => '+1-555-111-2222']);

    $response = $this->actingAs($admin)->get(route('guests.index', ['search' => '839-2041']));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('guests.data.0.id', $target->id)
            ->where('guests.total', 1)
        );
});

test('7. search by guest reference or ID number returns matching guests', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $target = Guest::factory()->create([
        'id_type' => GuestIdType::Passport,
        'id_number' => 'PASSPORT-XYZ-9901',
    ]);
    $other = Guest::factory()->create(['id_number' => 'DL-12345']);

    // Search by ID number
    $response = $this->actingAs($admin)->get(route('guests.index', ['search' => 'XYZ-9901']));
    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('guests.data.0.id', $target->id)
            ->where('guests.total', 1)
        );

    // Search by GST reference number
    $gstNumber = 'GST-'.str_pad((string) $target->id, 5, '0', STR_PAD_LEFT);
    $responseGst = $this->actingAs($admin)->get(route('guests.index', ['search' => $gstNumber]));
    $responseGst->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('guests.data.0.id', $target->id)
            ->where('guests.total', 1)
        );
});

test('8. search is paginated and limits result sizes', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    Guest::factory()->count(25)->create(['last_name' => 'Smith']);

    $response = $this->actingAs($admin)->get(route('guests.index', ['search' => 'Smith']));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('guests.per_page', 15)
            ->where('guests.total', 25)
            ->has('guests.data', 15)
        );
});

test('9. search does not expose unauthorized guest information to customers', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    Guest::factory()->create(['last_name' => 'Confidential']);

    $this->actingAs($customer)
        ->get(route('guests.index', ['search' => 'Confidential']))
        ->assertForbidden();
});

// ──────────────────────────────────────────────
// GUEST EDITING (10 - 13)
// ──────────────────────────────────────────────

test('10. authorized staff can update permitted guest information', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create([
        'first_name' => 'Eleanor',
        'last_name' => 'Roosevelt',
        'phone' => '123-456',
    ]);

    $response = $this->actingAs($admin)->patch(route('guests.update', $guest), [
        'first_name' => 'Eleanor',
        'last_name' => 'Roosevelt-Updated',
        'email' => 'eleanor@example.com',
        'phone' => '555-7890',
        'address' => '1600 Pennsylvania Ave',
        'city' => 'Washington',
        'country' => 'USA',
        'id_type' => GuestIdType::Passport->value,
        'id_number' => 'USA-123456',
        'date_of_birth' => '1884-10-11',
        'notes' => 'VIP diplomat',
        'is_active' => true,
    ]);

    $response->assertRedirect(route('guests.show', $guest, absolute: false));
    $guest->refresh();
    expect($guest->last_name)->toBe('Roosevelt-Updated')
        ->and($guest->phone)->toBe('555-7890')
        ->and($guest->id_number)->toBe('USA-123456')
        ->and($guest->notes)->toBe('VIP diplomat');
});

test('11. unauthorized staff cannot edit guest', function () {
    $guest = Guest::factory()->create();
    $housekeeper = User::factory()->create(['role' => UserRole::Housekeeping]);

    $this->actingAs($housekeeper)
        ->patch(route('guests.update', $guest), [
            'first_name' => 'Hacked',
            'last_name' => 'Name',
        ])
        ->assertForbidden();

    expect($guest->fresh()->first_name)->not->toBe('Hacked');
});

test('12. editing guest information does not modify reservation history', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create(['first_name' => 'Original', 'last_name' => 'Guest']);
    $room = Room::factory()->create(['price_per_night' => 200]);

    $reservation = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'total_amount' => 600.00,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->actingAs($admin)->patch(route('guests.update', $guest), [
        'first_name' => 'Modified',
        'last_name' => 'GuestName',
        'is_active' => true,
    ]);

    $reservation->refresh();
    expect($reservation->guest_id)->toBe($guest->id)
        ->and((string) $reservation->total_amount)->toBe('600.00')
        ->and($reservation->status)->toBe(ReservationStatus::CheckedIn);
});

test('13. editing guest information does not modify folio or payment records', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $room = Room::factory()->create();
    $reservation = Reservation::factory()->create(['guest_id' => $guest->id, 'room_id' => $room->id]);

    $charge = FolioCharge::create([
        'reservation_id' => $reservation->id,
        'charge_category' => FolioChargeCategory::Restaurant,
        'description' => 'Room Dining',
        'quantity' => 1,
        'unit_price' => 75.50,
        'total_amount' => 75.50,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $reservation->id,
        'amount' => 75.50,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => now()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)->patch(route('guests.update', $guest), [
        'first_name' => 'NewName',
        'last_name' => 'NewLastName',
        'is_active' => true,
    ]);

    $charge->refresh();
    $payment->refresh();
    expect((string) $charge->total_amount)->toBe('75.50')
        ->and((string) $payment->amount)->toBe('75.50')
        ->and($payment->reservation_id)->toBe($reservation->id);
});

// ──────────────────────────────────────────────
// RESERVATION HISTORY (14 - 20)
// ──────────────────────────────────────────────

test('14. guest profile shows current reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $reservation = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('currentReservation.id', $reservation->id)
            ->where('stats.current_stay', true)
        );
});

test('15. guest profile shows upcoming reservations', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $reservation = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(5)->toDateString(),
        'check_out_date' => now()->addDays(8)->toDateString(),
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('upcomingReservation.id', $reservation->id)
        );
});

test('16. guest profile shows completed reservations', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    Reservation::factory()->create([
        'guest_id' => $guest->id,
        'status' => ReservationStatus::CheckedOut,
        'check_out_date' => now()->subDays(2)->toDateString(),
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.completed_stays', 1)
            ->where('stats.total_stays', 1)
        );
});

test('17. guest profile shows cancelled reservations', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    Reservation::factory()->create([
        'guest_id' => $guest->id,
        'status' => ReservationStatus::Cancelled,
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.cancellations_count', 1)
        );
});

test('18. guest profile shows no-show reservations', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    Reservation::factory()->create([
        'guest_id' => $guest->id,
        'status' => ReservationStatus::NoShow,
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.no_shows_count', 1)
        );
});

test('19. reservation history is paginated', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    Reservation::factory()->count(15)->create(['guest_id' => $guest->id]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservations.per_page', 10)
            ->where('reservations.total', 15)
            ->has('reservations.data', 10)
        );
});

test('20. reservation links point to correct existing reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $guest->id]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('reservations.data.0.id', $res->id)
            ->where('reservations.data.0.reservation_number', $res->reservation_number)
        );
});

// ──────────────────────────────────────────────
// ROOM HISTORY (21 - 22)
// ──────────────────────────────────────────────

test('21. existing room move history appears correctly on guest profile', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $roomA = Room::factory()->create(['room_number' => '101']);
    $roomB = Room::factory()->create(['room_number' => '202']);

    $res = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomB->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    RoomMove::create([
        'reservation_id' => $res->id,
        'from_room_id' => $roomA->id,
        'to_room_id' => $roomB->id,
        'moved_by_user_id' => $admin->id,
        'moved_at' => now(),
        'reason' => 'AC maintenance upgrade',
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->has('roomMoves', 1)
            ->where('roomMoves.0.from_room_number', '101')
            ->where('roomMoves.0.to_room_number', '202')
            ->where('roomMoves.0.reason', 'AC maintenance upgrade')
        );
});

test('22. room move history remains associated with the correct reservation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $roomA = Room::factory()->create();
    $roomB = Room::factory()->create();

    $res = Reservation::factory()->create(['guest_id' => $guest->id, 'room_id' => $roomB->id]);

    $move = RoomMove::create([
        'reservation_id' => $res->id,
        'from_room_id' => $roomA->id,
        'to_room_id' => $roomB->id,
        'moved_by_user_id' => $admin->id,
        'moved_at' => now(),
        'reason' => 'Plumbing inspection',
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('roomMoves.0.reservation_number', $res->reservation_number)
        );
});

// ──────────────────────────────────────────────
// FINANCIAL HISTORY (23 - 26)
// ──────────────────────────────────────────────

test('23. authorized staff can see permitted financial information', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $res = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'price_per_night' => 100.00,
        'number_of_nights' => 3,
        'total_amount' => 300.00,
    ]);

    Payment::createWithGeneratedNumber([
        'reservation_id' => $res->id,
        'amount' => 200.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => now()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('financials.total_charges', '300.00')
            ->where('financials.total_paid', '200.00')
            ->where('financials.outstanding_balance', '100.00')
        );
});

test('24. financial totals match existing folio calculations without discrepancies', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $guest->id]);
    $res->charges()->delete();

    FolioCharge::create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Breakfast,
        'description' => 'Dinner',
        'quantity' => 2,
        'unit_price' => 45.25,
        'total_amount' => 90.50,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('financials.total_charges', '90.50')
            ->where('financials.outstanding_balance', '90.50')
        );
});

test('25. guest profile does not introduce duplicate financial calculations', function () {
    $guest = Guest::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $guest->id]);
    $res->charges()->delete();

    FolioCharge::create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Other,
        'description' => 'Massage',
        'quantity' => 1,
        'unit_price' => 120.00,
        'total_amount' => 120.00,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Voided, // voided charges must not count!
    ]);

    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('financials.total_charges', '0.00')
            ->where('financials.outstanding_balance', '0.00')
        );
});

test('26. customer cannot access another guests financial information', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $otherGuest = Guest::factory()->create();

    $this->actingAs($customer)
        ->get(route('guests.show', $otherGuest))
        ->assertForbidden();
});

// ──────────────────────────────────────────────
// DUPLICATE DETECTION (27 - 31)
// ──────────────────────────────────────────────

test('27. exact email match produces a potential duplicate', function () {
    $guestA = Guest::factory()->create(['email' => 'duplicate.check@example.com']);
    $guestB = Guest::factory()->create(['email' => 'duplicate.check@example.com']);

    $guestService = app(GuestService::class);
    $duplicates = $guestService->findDuplicatesFor($guestA);

    expect($duplicates->pluck('guest.id'))->toContain($guestB->id);
    $match = $duplicates->firstWhere('guest.id', $guestB->id);
    expect($match['reasons'])->toContain('Exact email match')
        ->and($match['confidence'])->toBe('high');
});

test('28. exact phone match produces a potential duplicate', function () {
    $guestA = Guest::factory()->create(['phone' => '+1 (555) 987-6543']);
    $guestB = Guest::factory()->create(['phone' => '15559876543']);

    $guestService = app(GuestService::class);
    $duplicates = $guestService->findDuplicatesFor($guestA);

    expect($duplicates->pluck('guest.id'))->toContain($guestB->id);
    $match = $duplicates->firstWhere('guest.id', $guestB->id);
    expect($match['reasons'])->toContain('Exact phone match');
});

test('29. exact ID match produces a potential duplicate', function () {
    $guestA = Guest::factory()->create([
        'id_type' => GuestIdType::Passport,
        'id_number' => 'PASS-998877',
    ]);
    $guestB = Guest::factory()->create([
        'id_type' => GuestIdType::Passport,
        'id_number' => 'PASS-998877',
    ]);

    $guestService = app(GuestService::class);
    $duplicates = $guestService->findDuplicatesFor($guestA);

    expect($duplicates->pluck('guest.id'))->toContain($guestB->id);
    $match = $duplicates->firstWhere('guest.id', $guestB->id);
    expect($match['reasons'])->toContain('Exact ID number match');
});

test('30. name-only match does not automatically merge guests', function () {
    $guestA = Guest::factory()->create([
        'first_name' => 'John',
        'last_name' => 'Doe',
        'email' => 'john.one@example.com',
    ]);
    $guestB = Guest::factory()->create([
        'first_name' => 'John',
        'last_name' => 'Doe',
        'email' => 'john.two@example.com',
    ]);

    $guestService = app(GuestService::class);
    $duplicates = $guestService->findDuplicatesFor($guestA);

    // Detected as candidate with medium confidence, but records remain separate in database
    $match = $duplicates->firstWhere('guest.id', $guestB->id);
    expect($match)->not->toBeNull()
        ->and($match['confidence'])->toBe('medium');

    expect($guestA->fresh()->merged_into_guest_id)->toBeNull()
        ->and($guestB->fresh()->merged_into_guest_id)->toBeNull();
});

test('31. potential duplicate is clearly presented for staff review on guest profile', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guestA = Guest::factory()->create(['email' => 'review.match@example.com']);
    $guestB = Guest::factory()->create(['email' => 'review.match@example.com']);

    $this->actingAs($admin)->get(route('guests.show', $guestA))
        ->assertInertia(fn (Assert $page) => $page
            ->has('potentialDuplicates', 1)
            ->where('potentialDuplicates.0.guest.id', $guestB->id)
            ->where('potentialDuplicates.0.reasons.0', 'Exact email match')
            ->where('potentialDuplicates.0.confidence', 'high')
        );
});

// ──────────────────────────────────────────────
// MERGE WORKFLOW (32 - 42)
// ──────────────────────────────────────────────

test('32. authorized staff can merge two eligible guest profiles', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create(['first_name' => 'Ada', 'last_name' => 'Lovelace']);
    $target = Guest::factory()->create(['first_name' => 'Ada', 'last_name' => 'Lovelace-Byron']);

    $response = $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Consolidating duplicate profile created during check-in',
    ]);

    $response->assertRedirect(route('guests.show', $target));
    $source->refresh();
    $target->refresh();

    expect($source->is_active)->toBeFalse()
        ->and($source->merged_into_guest_id)->toBe($target->id)
        ->and($source->merged_at)->not->toBeNull();
});

test('33. merge requires explicit confirmation', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => false,
        'reason' => 'Testing validation',
    ])->assertSessionHasErrors(['confirm']);

    expect($source->fresh()->merged_into_guest_id)->toBeNull();
});

test('34. reservation references move to surviving guest', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();

    $res1 = Reservation::factory()->create(['guest_id' => $source->id]);
    $res2 = Reservation::factory()->create(['guest_id' => $source->id]);

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Merge duplicate reservations',
    ]);

    $res1->refresh();
    $res2->refresh();
    expect($res1->guest_id)->toBe($target->id)
        ->and($res2->guest_id)->toBe($target->id);
});

test('35. historical reservations remain intact during merge', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();

    $pastRes = Reservation::factory()->create([
        'guest_id' => $source->id,
        'status' => ReservationStatus::CheckedOut,
        'total_amount' => 550.00,
        'check_in_date' => now()->subDays(10)->toDateString(),
        'check_out_date' => now()->subDays(7)->toDateString(),
    ]);

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Historical integrity check',
    ]);

    $pastRes->refresh();
    expect($pastRes->status)->toBe(ReservationStatus::CheckedOut)
        ->and((string) $pastRes->total_amount)->toBe('550.00')
        ->and($pastRes->guest_id)->toBe($target->id);
});

test('36. folio charges remain intact during merge', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $source->id]);

    $charge = FolioCharge::create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Laundry,
        'description' => 'Suit pressing',
        'quantity' => 1,
        'unit_price' => 35.00,
        'total_amount' => 35.00,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Preserve charges',
    ]);

    $charge->refresh();
    expect((string) $charge->total_amount)->toBe('35.00')
        ->and($charge->reservation_id)->toBe($res->id);
});

test('37. payments remain intact during merge', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $source->id]);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $res->id,
        'amount' => 150.00,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => now()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Preserve payments',
    ]);

    $payment->refresh();
    expect((string) $payment->amount)->toBe('150.00')
        ->and($payment->reservation_id)->toBe($res->id);
});

test('38. room move history remains intact through reservations during merge', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();
    $roomA = Room::factory()->create();
    $roomB = Room::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $source->id, 'room_id' => $roomB->id]);

    $move = RoomMove::create([
        'reservation_id' => $res->id,
        'from_room_id' => $roomA->id,
        'to_room_id' => $roomB->id,
        'moved_by_user_id' => $admin->id,
        'moved_at' => now(),
        'reason' => 'Upgrade',
    ]);

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Preserve room moves',
    ]);

    $move->refresh();
    expect($move->reservation_id)->toBe($res->id)
        ->and($res->fresh()->guest_id)->toBe($target->id);
});

test('39. source guest is safely archived and not hard-deleted', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Archival test',
    ]);

    $this->assertDatabaseHas('guests', [
        'id' => $source->id,
        'is_active' => false,
        'merged_into_guest_id' => $target->id,
    ]);
});

test('40. merge audit record is created in guest_merges table', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();
    Reservation::factory()->count(2)->create(['guest_id' => $source->id]);

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Duplicate created on arrival',
        'notes' => 'Staff confirmed via telephone verification',
    ]);

    $this->assertDatabaseHas('guest_merges', [
        'source_guest_id' => $source->id,
        'surviving_guest_id' => $target->id,
        'user_id' => $admin->id,
        'reason' => 'Duplicate created on arrival',
        'notes' => 'Staff confirmed via telephone verification',
        'reservations_moved_count' => 2,
    ]);
});

test('41. unauthorized users cannot merge guests', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();

    $this->actingAs($customer)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Unauthorized merge',
    ])->assertForbidden();

    expect($source->fresh()->merged_into_guest_id)->toBeNull();
});

test('42. merge rolls back completely if any operation fails', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $target = Guest::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $source->id]);

    // Force failure by passing an already merged target
    $otherTarget = Guest::factory()->create();
    $target->update(['merged_into_guest_id' => $otherTarget->id]);

    $response = $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Rollback check',
    ]);

    $response->assertSessionHasErrors(['source_guest_id']);
    $res->refresh();
    $source->refresh();
    expect($res->guest_id)->toBe($source->id)
        ->and($source->is_active)->toBeTrue()
        ->and($source->merged_into_guest_id)->toBeNull();
});

// ──────────────────────────────────────────────
// ACCOUNT SAFETY (43 - 44)
// ──────────────────────────────────────────────

test('43. two guest profiles with separate authenticated customer accounts cannot be blindly merged', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $customerA = User::factory()->create(['role' => UserRole::Customer]);
    $customerB = User::factory()->create(['role' => UserRole::Customer]);

    $guestA = Guest::factory()->create();
    $guestB = Guest::factory()->create();

    Reservation::factory()->create(['guest_id' => $guestA->id, 'customer_id' => $customerA->id]);
    Reservation::factory()->create(['guest_id' => $guestB->id, 'customer_id' => $customerB->id]);

    $response = $this->actingAs($admin)->post(route('guests.merge', $guestB), [
        'source_guest_id' => $guestA->id,
        'confirm' => true,
        'reason' => 'Accidental merge of different customer accounts',
    ]);

    $response->assertSessionHasErrors(['source_guest_id']);
    expect(session('errors')->first('source_guest_id'))->toContain('different authenticated customer accounts');

    // Both remain unmerged
    expect($guestA->fresh()->merged_into_guest_id)->toBeNull()
        ->and($guestB->fresh()->merged_into_guest_id)->toBeNull();
});

test('44. existing customer account ownership remains consistent after valid merge', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $source = Guest::factory()->create(); // Walk-in front-desk profile (no customer account)
    $target = Guest::factory()->create(); // Web booking guest profile

    $res1 = Reservation::factory()->create(['guest_id' => $source->id, 'customer_id' => null]);
    $res2 = Reservation::factory()->create(['guest_id' => $target->id, 'customer_id' => $customer->id]);

    $this->actingAs($admin)->post(route('guests.merge', $target), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Merging walk-in booking into registered member profile',
    ])->assertRedirect();

    $res1->refresh();
    $res2->refresh();
    expect($res1->guest_id)->toBe($target->id)
        ->and($res2->guest_id)->toBe($target->id)
        ->and($res2->customer_id)->toBe($customer->id);
});

// ──────────────────────────────────────────────
// GUEST CREATION DUPLICATE PREVENTION (45 - 48)
// ──────────────────────────────────────────────

test('45. creating a guest with an exact existing email detects a likely duplicate', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $existing = Guest::factory()->create(['email' => 'duplicate.email@example.com']);

    $response = $this->actingAs($admin)
        ->from(route('guests.create'))
        ->post(route('guests.store'), [
            'first_name' => 'Jane',
            'last_name' => 'Smith',
            'email' => 'duplicate.email@example.com',
        ]);

    $response->assertRedirect(route('guests.create'))
        ->assertSessionHas('potential_duplicates');

    expect(Guest::where('email', 'duplicate.email@example.com')->count())->toBe(1);
});

test('46. creating a guest with an exact existing phone detects a likely duplicate', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $existing = Guest::factory()->create(['phone' => '+1-555-444-3333']);

    $response = $this->actingAs($admin)
        ->from(route('guests.create'))
        ->post(route('guests.store'), [
            'first_name' => 'Bob',
            'last_name' => 'Johnson',
            'phone' => '15554443333',
        ]);

    $response->assertRedirect(route('guests.create'))
        ->assertSessionHas('potential_duplicates');

    expect(Guest::where('last_name', 'Johnson')->exists())->toBeFalse();
});

test('47. staff can intentionally continue when a genuinely new guest is required', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $existing = Guest::factory()->create(['email' => 'shared.office@example.com']);

    $response = $this->actingAs($admin)
        ->post(route('guests.store'), [
            'first_name' => 'Different',
            'last_name' => 'Person',
            'email' => 'shared.office@example.com',
            'confirm_duplicate' => true,
        ]);

    $response->assertRedirect(route('guests.index', absolute: false));
    expect(Guest::where('email', 'shared.office@example.com')->count())->toBe(2);
});

test('48. existing guest selection does not create another duplicate', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $existing = Guest::factory()->create(['email' => 'existing.client@example.com']);
    $room = Room::factory()->create(['price_per_night' => 150]);

    $response = $this->actingAs($admin)->post(route('reservations.store'), [
        'guest_mode' => 'existing',
        'guest_id' => $existing->id,
        'room_id' => $room->id,
        'check_in_date' => now()->addDays(2)->toDateString(),
        'check_out_date' => now()->addDays(4)->toDateString(),
        'adults' => 1,
        'amount_paid' => 0,
        'payment_date' => now()->toDateString(),
    ]);

    $response->assertRedirect();
    expect(Guest::where('email', 'existing.client@example.com')->count())->toBe(1);
});

// ──────────────────────────────────────────────
// REGRESSION VERIFICATIONS (Sections 22 & 23)
// ──────────────────────────────────────────────

test('49. regression: guest CRM does not alter folio balances or financial calculations', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $room = Room::factory()->create(['price_per_night' => 100]);
    $res = Reservation::factory()->create(['guest_id' => $guest->id, 'room_id' => $room->id]);
    $res->charges()->delete();

    $charge1 = FolioCharge::create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Room,
        'description' => '2 nights',
        'quantity' => 1,
        'unit_price' => 200.00,
        'total_amount' => 200.00,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    $charge2 = FolioCharge::create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Minibar,
        'description' => 'Drinks',
        'quantity' => 1,
        'unit_price' => 45.75,
        'total_amount' => 45.75,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $res->id,
        'amount' => 100.00,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => now()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    // View guest profile
    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('financials.total_charges', '245.75')
            ->where('financials.total_paid', '100.00')
            ->where('financials.outstanding_balance', '145.75')
        );

    // Ensure database records were untouched
    expect((string) $charge1->fresh()->total_amount)->toBe('200.00')
        ->and((string) $charge2->fresh()->total_amount)->toBe('45.75')
        ->and((string) $payment->fresh()->amount)->toBe('100.00');
});

test('50. regression: guest CRM does not alter reservation status transitions or room moves', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guest = Guest::factory()->create();
    $roomA = Room::factory()->create(['status' => RoomStatus::Occupied]);
    $roomB = Room::factory()->create(['status' => RoomStatus::Available]);

    $res = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $roomA->id,
        'status' => ReservationStatus::CheckedIn,
    ]);

    // Room move
    $this->actingAs($admin)->post(route('reservations.move-room', $res), [
        'to_room_id' => $roomB->id,
        'reason' => 'Guest requested higher floor',
    ])->assertRedirect();

    $res->refresh();
    $roomA->refresh();
    $roomB->refresh();

    expect($res->room_id)->toBe($roomB->id)
        ->and($res->status)->toBe(ReservationStatus::CheckedIn)
        ->and($roomA->status)->toBe(RoomStatus::Cleaning)
        ->and($roomB->status)->toBe(RoomStatus::Occupied);

    // View profile and confirm room move shows up accurately
    $this->actingAs($admin)->get(route('guests.show', $guest))
        ->assertInertia(fn (Assert $page) => $page
            ->has('roomMoves', 1)
            ->where('roomMoves.0.from_room_number', $roomA->room_number)
            ->where('roomMoves.0.to_room_number', $roomB->room_number)
        );
});

// ──────────────────────────────────────────────
// DATA INTEGRITY HARDENING (51 - 58)
// ──────────────────────────────────────────────

test('51. historical data preservation: IDs, dates, statuses, amounts, and audit trail are preserved without alteration', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create(['first_name' => 'Source', 'last_name' => 'Guest']);
    $surviving = Guest::factory()->create(['first_name' => 'Surviving', 'last_name' => 'Guest']);

    $room101 = Room::factory()->create(['room_number' => '101', 'price_per_night' => 200]);
    $room102 = Room::factory()->create(['room_number' => '102', 'price_per_night' => 150]);
    $room201 = Room::factory()->create(['room_number' => '201', 'price_per_night' => 300]);

    // Res 1 on source: CheckedOut, with charges, payments, and room move
    $res1 = Reservation::factory()->create([
        'guest_id' => $source->id,
        'room_id' => $room101->id,
        'status' => ReservationStatus::CheckedOut,
        'check_in_date' => now()->subDays(14)->toDateString(),
        'check_out_date' => now()->subDays(10)->toDateString(),
        'total_amount' => 400.00,
    ]);
    $res1->charges()->delete();

    $charge1 = FolioCharge::create([
        'reservation_id' => $res1->id,
        'charge_category' => FolioChargeCategory::Room,
        'description' => '2 nights lodging',
        'quantity' => 2,
        'unit_price' => 200.00,
        'total_amount' => 400.00,
        'charge_date' => now()->subDays(14)->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    $charge2 = FolioCharge::create([
        'reservation_id' => $res1->id,
        'charge_category' => FolioChargeCategory::Restaurant,
        'description' => 'Fine Dining',
        'quantity' => 1,
        'unit_price' => 75.50,
        'total_amount' => 75.50,
        'charge_date' => now()->subDays(13)->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    $payment1 = Payment::createWithGeneratedNumber([
        'reservation_id' => $res1->id,
        'amount' => 475.50,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => now()->subDays(10)->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    $roomMove = RoomMove::create([
        'reservation_id' => $res1->id,
        'from_room_id' => $room102->id,
        'to_room_id' => $room101->id,
        'moved_by_user_id' => $admin->id,
        'moved_at' => now()->subDays(12),
        'reason' => 'Guest room upgrade',
        'notes' => 'Complimentary move to suite',
    ]);

    // Res 2 on source: NoShow
    $res2 = Reservation::factory()->create([
        'guest_id' => $source->id,
        'room_id' => $room102->id,
        'status' => ReservationStatus::NoShow,
        'check_in_date' => now()->subDays(5)->toDateString(),
        'check_out_date' => now()->subDays(3)->toDateString(),
        'no_show_at' => now()->subDays(5),
        'no_show_by_user_id' => $admin->id,
        'total_amount' => 150.00,
    ]);

    // Res 3 on surviving: CheckedIn
    $res3 = Reservation::factory()->create([
        'guest_id' => $surviving->id,
        'room_id' => $room201->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => now()->toDateString(),
        'check_out_date' => now()->addDays(3)->toDateString(),
        'total_amount' => 300.00,
    ]);

    // Save baseline snapshot of IDs
    $res1Id = $res1->id;
    $res2Id = $res2->id;
    $res3Id = $res3->id;
    $charge1Id = $charge1->id;
    $charge2Id = $charge2->id;
    $payment1Id = $payment1->id;
    $roomMoveId = $roomMove->id;

    // Perform merge
    $response = $this->actingAs($admin)->post(route('guests.merge', $surviving), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Comprehensive historical integrity audit',
        'notes' => 'Testing zero mutation of historical financial facts',
    ]);

    $response->assertRedirect(route('guests.show', $surviving));

    // Verify source guest status
    $source->refresh();
    expect($source->is_active)->toBeFalse()
        ->and($source->merged_into_guest_id)->toBe($surviving->id)
        ->and($source->merged_at)->not->toBeNull();

    // Verify surviving guest status
    $surviving->refresh();
    expect($surviving->is_active)->toBeTrue()
        ->and($surviving->merged_into_guest_id)->toBeNull();

    // Verify all reservation ownership & immutability
    $res1->refresh();
    $res2->refresh();
    $res3->refresh();

    expect($res1->guest_id)->toBe($surviving->id)
        ->and($res1->id)->toBe($res1Id)
        ->and($res1->status)->toBe(ReservationStatus::CheckedOut)
        ->and($res1->check_in_date->toDateString())->toBe(now()->subDays(14)->toDateString())
        ->and($res1->check_out_date->toDateString())->toBe(now()->subDays(10)->toDateString())
        ->and((string) $res1->total_amount)->toBe('400.00');

    expect($res2->guest_id)->toBe($surviving->id)
        ->and($res2->id)->toBe($res2Id)
        ->and($res2->status)->toBe(ReservationStatus::NoShow)
        ->and($res2->no_show_at)->not->toBeNull()
        ->and($res2->no_show_by_user_id)->toBe($admin->id);

    expect($res3->guest_id)->toBe($surviving->id)
        ->and($res3->id)->toBe($res3Id)
        ->and($res3->status)->toBe(ReservationStatus::CheckedIn);

    // Verify folio charges immutability
    $charge1->refresh();
    $charge2->refresh();

    expect($charge1->id)->toBe($charge1Id)
        ->and($charge1->reservation_id)->toBe($res1Id)
        ->and((string) $charge1->total_amount)->toBe('400.00')
        ->and((string) $charge1->unit_price)->toBe('200.00')
        ->and($charge1->quantity)->toBe(2)
        ->and($charge1->status)->toBe(FolioChargeStatus::Active);

    expect($charge2->id)->toBe($charge2Id)
        ->and($charge2->reservation_id)->toBe($res1Id)
        ->and((string) $charge2->total_amount)->toBe('75.50')
        ->and($charge2->status)->toBe(FolioChargeStatus::Active);

    // Verify payments immutability
    $payment1->refresh();
    expect($payment1->id)->toBe($payment1Id)
        ->and($payment1->reservation_id)->toBe($res1Id)
        ->and((string) $payment1->amount)->toBe('475.50')
        ->and($payment1->payment_method)->toBe(PaymentMethod::Card)
        ->and($payment1->status)->toBe(PaymentStatus::Paid);

    // Verify room move immutability
    $roomMove->refresh();
    expect($roomMove->id)->toBe($roomMoveId)
        ->and($roomMove->reservation_id)->toBe($res1Id)
        ->and($roomMove->from_room_id)->toBe($room102->id)
        ->and($roomMove->to_room_id)->toBe($room101->id)
        ->and($roomMove->reason)->toBe('Guest room upgrade');
});

test('52. transaction rollback: failure mid-transaction restores reservations, avoids archival, and leaves no partial audit record', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $surviving = Guest::factory()->create();
    $res1 = Reservation::factory()->create(['guest_id' => $source->id]);
    $res2 = Reservation::factory()->create(['guest_id' => $source->id]);

    $dispatcher = GuestMerge::getEventDispatcher();
    // Force failure mid-transaction AFTER reservations and source guest have already been updated in DB
    GuestMerge::saving(function () {
        throw new RuntimeException('Simulated mid-transaction catastrophic failure during audit record persistence');
    });

    try {
        app(GuestService::class)->merge(
            sourceGuest: $source,
            survivingGuest: $surviving,
            staffUser: $admin,
            reason: 'Test atomic rollback',
        );
        $this->fail('Expected exception was not thrown');
    } catch (RuntimeException $e) {
        expect($e->getMessage())->toContain('Simulated mid-transaction catastrophic failure');
    } finally {
        GuestMerge::flushEventListeners();
        if ($dispatcher) {
            GuestMerge::setEventDispatcher($dispatcher);
        }
    }

    // Verify database state is 100% restored
    $res1->refresh();
    $res2->refresh();
    $source->refresh();
    $surviving->refresh();

    expect($res1->guest_id)->toBe($source->id)
        ->and($res2->guest_id)->toBe($source->id)
        ->and($source->is_active)->toBeTrue()
        ->and($source->merged_into_guest_id)->toBeNull()
        ->and($source->merged_at)->toBeNull()
        ->and($surviving->merged_into_guest_id)->toBeNull()
        ->and(GuestMerge::count())->toBe(0);
});

test('53. repeated merge safety: merging already-merged profile A -> B again is safely rejected', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guestA = Guest::factory()->create();
    $guestB = Guest::factory()->create();
    $res = Reservation::factory()->create(['guest_id' => $guestA->id]);

    // Initial valid merge
    $this->actingAs($admin)->post(route('guests.merge', $guestB), [
        'source_guest_id' => $guestA->id,
        'confirm' => true,
        'reason' => 'First merge',
    ])->assertRedirect(route('guests.show', $guestB));

    expect(GuestMerge::count())->toBe(1)
        ->and($res->fresh()->guest_id)->toBe($guestB->id);

    // Attempt repeated merge A -> B again
    $response = $this->actingAs($admin)->post(route('guests.merge', $guestB), [
        'source_guest_id' => $guestA->id,
        'confirm' => true,
        'reason' => 'Repeat merge attempt',
    ]);

    $response->assertSessionHasErrors(['source_guest_id']);
    expect(GuestMerge::count())->toBe(1)
        ->and($guestB->fresh()->merged_into_guest_id)->toBeNull()
        ->and($guestA->fresh()->merged_into_guest_id)->toBe($guestB->id);
});

test('54. circular merge prevention: attempting B -> A after A -> B is safely rejected', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guestA = Guest::factory()->create();
    $guestB = Guest::factory()->create();

    // A merged into B
    $this->actingAs($admin)->post(route('guests.merge', $guestB), [
        'source_guest_id' => $guestA->id,
        'confirm' => true,
        'reason' => 'First merge',
    ])->assertRedirect(route('guests.show', $guestB));

    // Attempt circular merge B -> A
    $response = $this->actingAs($admin)->post(route('guests.merge', $guestA), [
        'source_guest_id' => $guestB->id,
        'confirm' => true,
        'reason' => 'Circular merge attempt',
    ]);

    $response->assertSessionHasErrors(['source_guest_id']);
    expect(GuestMerge::count())->toBe(1)
        ->and($guestB->fresh()->merged_into_guest_id)->toBeNull()
        ->and($guestA->fresh()->merged_into_guest_id)->toBe($guestB->id);
});

test('55. customer account safety: prevents merge of different customer accounts and preserves single customer ownership', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $customer1 = User::factory()->create(['role' => UserRole::Customer]);
    $customer2 = User::factory()->create(['role' => UserRole::Customer]);

    $guest1 = Guest::factory()->create();
    $guest2 = Guest::factory()->create();

    $resC1 = Reservation::factory()->create(['guest_id' => $guest1->id, 'customer_id' => $customer1->id]);
    $resC2 = Reservation::factory()->create(['guest_id' => $guest2->id, 'customer_id' => $customer2->id]);

    // Collision rejection
    $this->actingAs($admin)->post(route('guests.merge', $guest2), [
        'source_guest_id' => $guest1->id,
        'confirm' => true,
        'reason' => 'Collision attempt',
    ])->assertSessionHasErrors(['source_guest_id']);

    expect(GuestMerge::count())->toBe(0)
        ->and($guest1->fresh()->merged_into_guest_id)->toBeNull()
        ->and($guest2->fresh()->merged_into_guest_id)->toBeNull()
        ->and($resC1->fresh()->guest_id)->toBe($guest1->id)
        ->and($resC1->fresh()->customer_id)->toBe($customer1->id)
        ->and($resC2->fresh()->customer_id)->toBe($customer2->id);

    // Now test valid merge with ONE customer account and ONE non-account guest
    $guestWalkin = Guest::factory()->create();
    $resWalkin = Reservation::factory()->create(['guest_id' => $guestWalkin->id, 'customer_id' => null]);

    $this->actingAs($admin)->post(route('guests.merge', $guest1), [
        'source_guest_id' => $guestWalkin->id,
        'confirm' => true,
        'reason' => 'Merging walk-in booking into authenticated customer profile',
    ])->assertRedirect(route('guests.show', $guest1));

    $resWalkin->refresh();
    $resC1->refresh();

    expect($guestWalkin->fresh()->is_active)->toBeFalse()
        ->and($guestWalkin->fresh()->merged_into_guest_id)->toBe($guest1->id)
        ->and($resWalkin->guest_id)->toBe($guest1->id)
        ->and($resWalkin->customer_id)->toBeNull()
        ->and($resC1->customer_id)->toBe($customer1->id);
});

test('56. duplicate detection is non-destructive: checking duplicates never merges, archives, or deletes records', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $guestA = Guest::factory()->create(['first_name' => 'Michael', 'last_name' => 'Scott', 'email' => 'michael@dunder.test']);
    $guestB = Guest::factory()->create(['first_name' => 'Michael', 'last_name' => 'Scott', 'email' => 'michael.scott@dunder.test']);

    $res = Reservation::factory()->create(['guest_id' => $guestA->id]);
    $charge = FolioCharge::create([
        'reservation_id' => $res->id,
        'charge_category' => FolioChargeCategory::Room,
        'description' => 'Room Charge',
        'quantity' => 1,
        'unit_price' => 100.00,
        'total_amount' => 100.00,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);
    $payment = Payment::createWithGeneratedNumber([
        'reservation_id' => $res->id,
        'amount' => 100.00,
        'payment_method' => PaymentMethod::Cash,
        'payment_date' => now()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    // Perform duplicate search via API
    $response = $this->actingAs($admin)->getJson(route('guests.check-duplicate', [
        'first_name' => 'Michael',
        'last_name' => 'Scott',
    ]));

    $response->assertOk()
        ->assertJsonStructure(['duplicates']);

    // Call guest show page which triggers findDuplicatesFor
    $this->actingAs($admin)->get(route('guests.show', $guestA))->assertOk();

    // Verify zero mutations
    expect(GuestMerge::count())->toBe(0)
        ->and(Guest::count())->toBe(2)
        ->and($guestA->fresh()->is_active)->toBeTrue()
        ->and($guestA->fresh()->merged_into_guest_id)->toBeNull()
        ->and($guestB->fresh()->is_active)->toBeTrue()
        ->and($guestB->fresh()->merged_into_guest_id)->toBeNull()
        ->and($res->fresh()->guest_id)->toBe($guestA->id)
        ->and((string) $charge->fresh()->total_amount)->toBe('100.00')
        ->and((string) $payment->fresh()->amount)->toBe('100.00');
});

test('57. already-merged profile displays banner, link to surviving profile, and disallows merge operations', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create(['first_name' => 'Source', 'last_name' => 'Merged']);
    $surviving = Guest::factory()->create(['first_name' => 'Surviving', 'last_name' => 'Active']);

    $this->actingAs($admin)->post(route('guests.merge', $surviving), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Profile consolidation',
    ]);

    // Inspect Inertia props on merged source guest profile
    $response = $this->actingAs($admin)->get(route('guests.show', $source));
    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/show')
            ->where('guest.id', $source->id)
            ->where('guest.is_active', false)
            ->where('guest.merged_into_guest_id', $surviving->id)
            ->where('guest.merged_into.id', $surviving->id)
            ->where('guest.merged_into.first_name', 'Surviving')
        );

    // Attempt to use merged source profile as source in another merge
    $thirdGuest = Guest::factory()->create();
    $this->actingAs($admin)->post(route('guests.merge', $thirdGuest), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Disallowed operation',
    ])->assertSessionHasErrors(['source_guest_id']);

    // Attempt to merge another guest INTO the already-merged profile
    $this->actingAs($admin)->post(route('guests.merge', $source), [
        'source_guest_id' => $thirdGuest->id,
        'confirm' => true,
        'reason' => 'Disallowed operation into merged profile',
    ])->assertSessionHasErrors(['source_guest_id']);
});

test('58. financial and room regression: merge does not alter monetary totals, room statuses, or housekeeping state', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $source = Guest::factory()->create();
    $surviving = Guest::factory()->create();

    $cleanRoom = Room::factory()->create(['status' => RoomStatus::Available]);
    $cleaningRoom = Room::factory()->create(['status' => RoomStatus::Cleaning]);
    $occupiedRoom = Room::factory()->create(['status' => RoomStatus::Occupied]);

    $res1 = Reservation::factory()->create([
        'guest_id' => $source->id,
        'room_id' => $occupiedRoom->id,
        'status' => ReservationStatus::CheckedIn,
        'total_amount' => 500.00,
    ]);
    $res1->charges()->delete();

    FolioCharge::create([
        'reservation_id' => $res1->id,
        'charge_category' => FolioChargeCategory::Room,
        'description' => 'Accommodations',
        'quantity' => 1,
        'unit_price' => 500.00,
        'total_amount' => 500.00,
        'charge_date' => now()->toDateString(),
        'status' => FolioChargeStatus::Active,
    ]);

    Payment::createWithGeneratedNumber([
        'reservation_id' => $res1->id,
        'amount' => 200.00,
        'payment_method' => PaymentMethod::Card,
        'payment_date' => now()->toDateString(),
        'status' => PaymentStatus::Paid,
    ]);

    // Perform merge
    $this->actingAs($admin)->post(route('guests.merge', $surviving), [
        'source_guest_id' => $source->id,
        'confirm' => true,
        'reason' => 'Regression check on finances and rooms',
    ])->assertRedirect();

    // Verify room status and housekeeping state remain 100% unchanged
    expect($cleanRoom->fresh()->status)->toBe(RoomStatus::Available)
        ->and($cleaningRoom->fresh()->status)->toBe(RoomStatus::Cleaning)
        ->and($occupiedRoom->fresh()->status)->toBe(RoomStatus::Occupied);

    // Verify financial aggregation on surviving profile via show
    $this->actingAs($admin)->get(route('guests.show', $surviving))
        ->assertInertia(fn (Assert $page) => $page
            ->where('financials.total_charges', '500.00')
            ->where('financials.total_paid', '200.00')
            ->where('financials.outstanding_balance', '300.00')
        );
});
