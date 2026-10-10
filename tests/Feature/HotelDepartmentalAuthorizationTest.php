<?php

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

function createHotelUser(UserRole $role, array $attributes = []): User
{
    return User::factory()->create(array_merge([
        'role' => $role,
        'is_active' => true,
    ], $attributes));
}

test('A. every role can access its intended pages', function () {
    $superAdmin = createHotelUser(UserRole::SuperAdmin);
    $manager = createHotelUser(UserRole::Manager);
    $frontDesk = createHotelUser(UserRole::FrontDesk);
    $housekeeping = createHotelUser(UserRole::Housekeeping);
    $finance = createHotelUser(UserRole::Finance);
    $customer = createHotelUser(UserRole::Customer);

    // Super Admin: full access
    $this->actingAs($superAdmin);
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('staff.index'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('checkinout.index'))->assertOk();
    $this->get(route('housekeeping.index'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('reports.index'))->assertOk();
    $this->get(route('night-audit.index'))->assertOk();

    // Manager: operational management + staff view + audit + reports
    $this->actingAs($manager);
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('staff.index'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('checkinout.index'))->assertOk();
    $this->get(route('housekeeping.index'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('reports.index'))->assertOk();
    $this->get(route('night-audit.index'))->assertOk();

    // Front Desk: front office + reservations + guests + checkin/out + rooms + payments
    $this->actingAs($frontDesk);
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('guests.index'))->assertOk();
    $this->get(route('checkinout.index'))->assertOk();
    $this->get(route('rooms.index'))->assertOk();
    $this->get(route('payments.index'))->assertOk();

    // Housekeeping: housekeeping board + rooms
    $this->actingAs($housekeeping);
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('housekeeping.index'))->assertOk();
    $this->get(route('rooms.index'))->assertOk();

    // Finance: payments + reports
    $this->actingAs($finance);
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('payments.index'))->assertOk();
    $this->get(route('reports.index'))->assertOk();

    // Customer: portal + booking + reservations + profile
    $this->actingAs($customer);
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('customer.booking.create'))->assertOk();
    $this->get(route('customer.reservations.index'))->assertOk();
    $this->get(route('profile.edit'))->assertOk();
});

test('B. every role is blocked from restricted pages', function () {
    $manager = createHotelUser(UserRole::Manager);
    $frontDesk = createHotelUser(UserRole::FrontDesk);
    $housekeeping = createHotelUser(UserRole::Housekeeping);
    $finance = createHotelUser(UserRole::Finance);
    $customer = createHotelUser(UserRole::Customer);

    // Front Desk must NOT access staff, night audit, reports, or room creation
    $this->actingAs($frontDesk);
    $this->get(route('staff.index'))->assertForbidden();
    $this->get(route('night-audit.index'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('rooms.create'))->assertForbidden();

    // Housekeeping must NOT access staff, reservations, checkinout, payments, reports, night audit
    $this->actingAs($housekeeping);
    $this->get(route('staff.index'))->assertForbidden();
    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('checkinout.index'))->assertForbidden();
    $this->get(route('payments.index'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('night-audit.index'))->assertForbidden();

    // Finance must NOT access staff, checkinout, housekeeping, night audit, or room creation
    $this->actingAs($finance);
    $this->get(route('staff.index'))->assertForbidden();
    $this->get(route('checkinout.index'))->assertForbidden();
    $this->get(route('housekeeping.index'))->assertForbidden();
    $this->get(route('night-audit.index'))->assertForbidden();
    $this->get(route('rooms.create'))->assertForbidden();

    // Manager must NOT access staff creation or room creation
    $this->actingAs($manager);
    $this->get(route('staff.create'))->assertForbidden();
    $this->get(route('rooms.create'))->assertForbidden();

    // Customer must NOT access any staff operations
    $this->actingAs($customer);
    $this->get(route('staff.index'))->assertForbidden();
    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('checkinout.index'))->assertForbidden();
    $this->get(route('guests.index'))->assertForbidden();
    $this->get(route('housekeeping.index'))->assertForbidden();
    $this->get(route('payments.index'))->assertForbidden();
    $this->get(route('reports.index'))->assertForbidden();
    $this->get(route('night-audit.index'))->assertForbidden();
});

test('C. sensitive backend operations are permission-protected server-side', function () {
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $reservation = Reservation::factory()->create([
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    $frontDesk = createHotelUser(UserRole::FrontDesk);
    $housekeeping = createHotelUser(UserRole::Housekeeping);
    $finance = createHotelUser(UserRole::Finance);
    $customer = createHotelUser(UserRole::Customer);

    // Check-in: FrontDesk can perform check-in
    $this->actingAs($frontDesk)
        ->patch(route('checkinout.checkin', $reservation))
        ->assertRedirect();
    expect($reservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);

    // Reset reservation for negative tests
    $reservation->update(['status' => ReservationStatus::Confirmed]);

    // Housekeeping, Finance, Customer CANNOT check-in
    $this->actingAs($housekeeping)->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->actingAs($finance)->patch(route('checkinout.checkin', $reservation))->assertForbidden();
    $this->actingAs($customer)->patch(route('checkinout.checkin', $reservation))->assertForbidden();

    // Room Move: FrontDesk can move room, Housekeeping & Finance cannot
    $this->actingAs($frontDesk)
        ->post(route('reservations.move-room', $reservation), [
            'room_id' => $newRoom->id,
            'reason' => 'Guest requested quiet wing',
        ])
        ->assertRedirect();
    expect($reservation->fresh()->room_id)->toBe($newRoom->id);

    $this->actingAs($housekeeping)
        ->post(route('reservations.move-room', $reservation), ['room_id' => $room->id, 'reason' => 'Test'])
        ->assertForbidden();

    $this->actingAs($finance)
        ->post(route('reservations.move-room', $reservation), ['room_id' => $room->id, 'reason' => 'Test'])
        ->assertForbidden();

    // No-show: FrontDesk can mark no-show, Housekeeping & Finance cannot
    $noShowRes = Reservation::factory()->create(['status' => ReservationStatus::Confirmed]);
    $this->actingAs($finance)->patch(route('reservations.no-show', $noShowRes))->assertForbidden();
    $this->actingAs($housekeeping)->patch(route('reservations.no-show', $noShowRes))->assertForbidden();
    $this->actingAs($frontDesk)->patch(route('reservations.no-show', $noShowRes))->assertRedirect();
    expect($noShowRes->fresh()->status)->toBe(ReservationStatus::NoShow);
});

test('D. Housekeeping cannot access financial operations and Finance cannot perform housekeeping operations', function () {
    $housekeeping = createHotelUser(UserRole::Housekeeping);
    $finance = createHotelUser(UserRole::Finance);
    $room = Room::factory()->create(['status' => RoomStatus::Cleaning]);
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::CheckedIn]);

    // Housekeeping cannot view or record payments
    $this->actingAs($housekeeping);
    $this->get(route('payments.index'))->assertForbidden();
    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 500,
        'payment_method' => PaymentMethod::Cash->value,
    ])->assertForbidden();

    // Finance can record payments
    $this->actingAs($finance);
    $this->get(route('payments.index'))->assertOk();
    $this->post(route('payments.store'), [
        'reservation_id' => $reservation->id,
        'amount' => 500,
        'payment_method' => PaymentMethod::Cash->value,
    ])->assertRedirect();

    // Finance cannot update housekeeping status
    $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ])->assertForbidden();

    // Housekeeping can update housekeeping status
    $this->actingAs($housekeeping);
    $this->patch(route('housekeeping.status', $room), [
        'status' => RoomStatus::Available->value,
    ])->assertRedirect();
});

test('E. Front Desk owns operational reservation workflow while Housekeeping and Finance are restricted', function () {
    $frontDesk = createHotelUser(UserRole::FrontDesk);
    $housekeeping = createHotelUser(UserRole::Housekeeping);
    $finance = createHotelUser(UserRole::Finance);
    $room = Room::factory()->create(['status' => RoomStatus::Available]);
    $reservation = Reservation::factory()->create(['status' => ReservationStatus::Confirmed, 'room_id' => $room->id]);

    // Front Desk can view and cancel reservations
    $this->actingAs($frontDesk);
    $this->get(route('reservations.index'))->assertOk();
    $this->get(route('reservations.show', $reservation))->assertOk();
    $this->patch(route('reservations.cancel', $reservation))->assertRedirect();
    expect($reservation->fresh()->status)->toBe(ReservationStatus::Cancelled);

    // Front Desk can collect payments
    $this->get(route('payments.index'))->assertOk();

    // Housekeeping and Finance cannot cancel reservations or check guests in/out
    $this->actingAs($housekeeping);
    $this->patch(route('reservations.cancel', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();

    $this->actingAs($finance);
    $this->patch(route('reservations.cancel', $reservation))->assertForbidden();
    $this->patch(route('checkinout.checkin', $reservation))->assertForbidden();
});

test('F. Guest merge is restricted to authorized roles (Manager & Super Admin)', function () {
    $manager = createHotelUser(UserRole::Manager);
    $superAdmin = createHotelUser(UserRole::SuperAdmin);
    $frontDesk = createHotelUser(UserRole::FrontDesk);
    $finance = createHotelUser(UserRole::Finance);

    $primaryGuest = Guest::factory()->create();
    $duplicateGuest1 = Guest::factory()->create();
    $duplicateGuest2 = Guest::factory()->create();

    // FrontDesk and Finance cannot merge guests
    $this->actingAs($frontDesk)
        ->post(route('guests.merge', $primaryGuest), ['duplicate_guest_id' => $duplicateGuest1->id])
        ->assertForbidden();

    $this->actingAs($finance)
        ->post(route('guests.merge', $primaryGuest), ['duplicate_guest_id' => $duplicateGuest1->id])
        ->assertForbidden();

    // Manager can merge guests
    $this->actingAs($manager)
        ->post(route('guests.merge', $primaryGuest), ['duplicate_guest_id' => $duplicateGuest1->id])
        ->assertRedirect();

    // Super Admin can merge guests
    $this->actingAs($superAdmin)
        ->post(route('guests.merge', $primaryGuest), ['duplicate_guest_id' => $duplicateGuest2->id])
        ->assertRedirect();
});

test('G. Customer data isolation is strictly enforced', function () {
    $customerA = createHotelUser(UserRole::Customer);
    $customerB = createHotelUser(UserRole::Customer);

    $reservationA = Reservation::factory()->create(['customer_id' => $customerA->id]);
    $reservationB = Reservation::factory()->create(['customer_id' => $customerB->id]);

    $this->actingAs($customerA);

    // Customer A can see their own reservation
    $this->get(route('customer.reservations.show', $reservationA))->assertOk();

    // Customer A cannot access Customer B's reservation (404/403)
    $this->get(route('customer.reservations.show', $reservationB))->assertNotFound();

    // Customer A cannot access internal staff CRM or staff reservations list
    $this->get(route('reservations.index'))->assertForbidden();
    $this->get(route('reservations.show', $reservationB))->assertForbidden();
    $this->get(route('guests.index'))->assertForbidden();
});

test('H. Manager cannot perform Super Admin staff management or settings operations', function () {
    $manager = createHotelUser(UserRole::Manager);
    $superAdmin = createHotelUser(UserRole::SuperAdmin);

    $this->actingAs($manager);

    // Manager cannot access staff creation
    $this->get(route('staff.create'))->assertForbidden();

    // Manager cannot post to create staff
    $this->post(route('staff.store'), [
        'name' => 'Attempted User',
        'email' => 'attempt@grandview.test',
        'role' => UserRole::FrontDesk->value,
        'password' => 'Password123!',
        'password_confirmation' => 'Password123!',
    ])->assertForbidden();

    // Manager cannot edit or disable Super Admin accounts
    $this->get(route('staff.edit', $superAdmin))->assertForbidden();
    $this->patch(route('staff.status', $superAdmin))->assertForbidden();
});

test('I. Super Admin retains full access across all operations', function () {
    $superAdmin = createHotelUser(UserRole::SuperAdmin);
    $otherUser = createHotelUser(UserRole::FrontDesk);

    $this->actingAs($superAdmin);

    $this->get(route('staff.index'))->assertOk();
    $this->get(route('staff.create'))->assertOk();
    $this->get(route('staff.edit', $otherUser))->assertOk();
    $this->patch(route('staff.status', $otherUser))->assertRedirect();
    $this->get(route('reports.index'))->assertOk();
    $this->get(route('night-audit.index'))->assertOk();
});

test('J. Seeder is idempotent and preserves custom passwords', function () {
    // 1. Create a custom user with a known hash
    $customEmail = 'custom_preserved_staff@grandview.test';
    $customHash = Hash::make('MyCustomSecretPassword#2026');

    User::create([
        'name' => 'Custom Preserved User',
        'email' => $customEmail,
        'password' => $customHash,
        'role' => UserRole::Manager,
        'is_active' => true,
    ]);

    // 2. Run the demo seeder
    $this->artisan('db:seed', ['--class' => 'DemoDataSeeder'])->assertSuccessful();

    // 3. Verify custom password was NOT altered
    $customUser = User::where('email', $customEmail)->first();
    expect($customUser)->not->toBeNull();
    expect($customUser->password)->toBe($customHash);

    // 4. Verify all 6 official departmental demo accounts exist with correct roles
    $expectedRoles = [
        'superadmin@grandview.test' => UserRole::SuperAdmin,
        'manager@grandview.test' => UserRole::Manager,
        'frontdesk@grandview.test' => UserRole::FrontDesk,
        'housekeeping@grandview.test' => UserRole::Housekeeping,
        'finance@grandview.test' => UserRole::Finance,
        'customer@grandview.test' => UserRole::Customer,
    ];

    foreach ($expectedRoles as $email => $role) {
        $user = User::where('email', $email)->first();
        expect($user)->not->toBeNull("Account {$email} must exist.");
        expect($user->role)->toBe($role, "Account {$email} must have role {$role->value}.");
        expect(Hash::check('GrandviewDemo!2026', $user->password))->toBeTrue("Account {$email} must have password GrandviewDemo!2026");
    }

    // Verify reservations@grandview.test does not exist
    expect(User::where('email', 'reservations@grandview.test')->first())->toBeNull();

    // 5. Re-run the demo seeder to verify idempotency (no duplicates, no failures)
    $this->artisan('db:seed', ['--class' => 'DemoDataSeeder'])->assertSuccessful();
    expect(User::where('email', 'superadmin@grandview.test')->count())->toBe(1);
    expect(User::where('email', 'manager@grandview.test')->count())->toBe(1);
    expect(User::where('email', 'reservations@grandview.test')->count())->toBe(0);
});
