<?php

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to the login page', function () {
    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('login'));
});

// ──────────────────────────────────────────────
// 1-6. Role Access
// ──────────────────────────────────────────────

test('super admin can access dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::SuperAdmin]));

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('isAccountant', false)
            ->where('userRole', UserRole::SuperAdmin->value));
});

test('admin can access dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('isAccountant', false)
            ->where('userRole', UserRole::Admin->value));
});

test('customer can access their guest dashboard', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($customer)->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('isAccountant', false)
            ->where('isCustomer', true)
            ->where('showAdministrativeData', false)
            ->where('userRole', UserRole::Customer->value)
            ->where('customerName', $customer->name)
            ->where('primaryReservation', null)
            ->has('recentReservations', 0)
            ->missing('stats')
            ->missing('recentPayments'));
});

test('customer dashboard shows their current stay and payment balance', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $otherCustomer = User::factory()->create(['role' => UserRole::Customer]);
    $room = Room::factory()->create([
        'room_number' => '401',
        'floor' => 4,
        'room_type' => 'suite',
        'image_path' => 'rooms/suite.webp',
    ]);
    $reservation = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(4)->toDateString(),
        'check_out_date' => now()->addDays(7)->toDateString(),
        'number_of_nights' => 3,
        'price_per_night' => 3000,
        'total_amount' => 9000,
    ]);
    Payment::factory()->create([
        'reservation_id' => $reservation->id,
        'amount' => 3000,
        'status' => PaymentStatus::Paid,
    ]);
    Reservation::factory()->create(['customer_id' => $otherCustomer->id]);

    $this->actingAs($customer)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('primaryReservation.id', $reservation->id)
            ->where('primaryReservation.room.room_number', '401')
            ->where('primaryReservation.room.floor', 4)
            ->where('primaryReservation.status', ReservationStatus::Confirmed->value)
            ->where('primaryReservation.total_amount', '9000.00')
            ->where('primaryReservation.total_paid', 3000)
            ->where('primaryReservation.remaining_balance', 6000)
            ->has('recentReservations', 1)
            ->where('recentReservations.0.id', $reservation->id));
});

test('customer dashboard prioritizes checked-in stays over upcoming stays', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $checkedIn = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => now()->subDay()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
    ]);
    Reservation::factory()->create([
        'customer_id' => $customer->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(5)->toDateString(),
        'check_out_date' => now()->addDays(7)->toDateString(),
    ]);

    $this->actingAs($customer)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('primaryReservation.id', $checkedIn->id)
            ->where('primaryReservation.status', ReservationStatus::CheckedIn->value));
});

test('customer dashboard treats cancelled and checked-out stays as history', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $cancelled = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'status' => ReservationStatus::Cancelled,
        'check_in_date' => '2026-08-01',
        'check_out_date' => '2026-08-03',
    ]);
    $checkedOut = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'status' => ReservationStatus::CheckedOut,
        'check_in_date' => '2026-09-01',
        'check_out_date' => '2026-09-03',
    ]);

    $this->actingAs($customer)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('primaryReservation', null)
            ->has('recentReservations', 2)
            ->where('recentReservations.0.id', $checkedOut->id)
            ->where('recentReservations.1.id', $cancelled->id));
});

test('customer dashboard detects overdue checkout when checked-in stay checkout date has passed', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $overdueStay = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => now()->subDays(5)->toDateString(),
        'check_out_date' => now()->subDay()->toDateString(),
    ]);

    $this->actingAs($customer)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('primaryReservation.id', $overdueStay->id)
            ->where('isOverdueCheckout', true)
            ->where('stayPhase', 'overdue_checkout'));
});

test('customer dashboard identifies active in-residence stays when checkout date is future or today', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $activeStay = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => now()->subDay()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($customer)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('primaryReservation.id', $activeStay->id)
            ->where('isOverdueCheckout', false)
            ->where('stayPhase', 'in_residence'));
});

test('customer dashboard distinguishes arriving today and upcoming stays', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $arrivingToday = Reservation::factory()->create([
        'customer_id' => $customer->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
    ]);

    $this->actingAs($customer)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('primaryReservation.id', $arrivingToday->id)
            ->where('stayPhase', 'arriving_today'));
});

test('customer dashboard strictly isolates data between customers', function () {
    $customerA = User::factory()->create(['role' => UserRole::Customer, 'name' => 'Alice Guest']);
    $customerB = User::factory()->create(['role' => UserRole::Customer, 'name' => 'Bob Traveler']);

    $resA = Reservation::factory()->create([
        'customer_id' => $customerA->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(2)->toDateString(),
        'check_out_date' => now()->addDays(4)->toDateString(),
    ]);

    $resB = Reservation::factory()->create([
        'customer_id' => $customerB->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(3)->toDateString(),
        'check_out_date' => now()->addDays(5)->toDateString(),
    ]);

    // Customer A only sees Res A
    $this->actingAs($customerA)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('customerName', 'Alice Guest')
            ->where('primaryReservation.id', $resA->id)
            ->has('recentReservations', 1)
            ->where('recentReservations.0.id', $resA->id));

    // Customer B only sees Res B
    $this->actingAs($customerB)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('customerName', 'Bob Traveler')
            ->where('primaryReservation.id', $resB->id)
            ->has('recentReservations', 1)
            ->where('recentReservations.0.id', $resB->id));
});

test('admin can access administrative dashboard data', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('isAccountant', false)
            ->where('showAdministrativeData', true)
            ->where('userRole', UserRole::Admin->value));
});

test('housekeeping can access dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Housekeeping]));

    $this->get(route('dashboard'))->assertOk();
});

test('maintenance gets 403 when accessing dashboard', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Maintenance]));

    $this->get(route('dashboard'))->assertForbidden();
});

// ──────────────────────────────────────────────
// 7-14. Real Data Accuracy
// ──────────────────────────────────────────────

test('total rooms count is correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Room::query()->delete();

    Room::factory()->count(3)->create(['is_active' => true]);
    Room::factory()->count(2)->create(['is_active' => false]);

    $expectedTotal = Room::count();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.total_rooms', $expectedTotal)
            ->where('roomOverview.total', $expectedTotal));
});

test('available room count is correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Room::query()->delete();

    Room::factory()->count(4)->create(['status' => RoomStatus::Available, 'is_active' => true]);
    Room::factory()->count(2)->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    Room::factory()->count(1)->create(['status' => RoomStatus::Available, 'is_active' => false]); // Inactive should not count as available

    $expectedAvailable = Room::where('is_active', true)->where('status', RoomStatus::Available)->count();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.available_rooms', $expectedAvailable)
            ->where('roomOverview.available', $expectedAvailable));
});

test('occupied room count is correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Room::query()->delete();

    Room::factory()->count(3)->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    Room::factory()->count(2)->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $expectedOccupied = Room::where('is_active', true)->where('status', RoomStatus::Occupied)->count();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.occupied_rooms', $expectedOccupied)
            ->where('roomOverview.occupied', $expectedOccupied));
});

test('today arrivals are correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Reservation::query()->delete();

    $today = now()->toDateString();
    $tomorrow = now()->addDay()->toDateString();

    // Today arrival with Confirmed status (should match)
    $arrivalToday1 = Reservation::factory()->create([
        'check_in_date' => $today,
        'status' => ReservationStatus::Confirmed,
    ]);
    $arrivalToday2 = Reservation::factory()->create([
        'check_in_date' => $today,
        'status' => ReservationStatus::Confirmed,
    ]);
    // Cancelled today arrival (should not match)
    Reservation::factory()->create([
        'check_in_date' => $today,
        'status' => ReservationStatus::Cancelled,
    ]);
    // Tomorrow arrival (should not match)
    Reservation::factory()->create([
        'check_in_date' => $tomorrow,
        'status' => ReservationStatus::Confirmed,
    ]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.today_arrivals_count', 2)
            ->has('todayArrivals', 2)
            ->where('todayArrivals.0.id', $arrivalToday1->id)
            ->where('todayArrivals.1.id', $arrivalToday2->id));
});

test('dashboard automatically shows pending and confirmed arrivals with room and guest context', function (UserRole $role) {
    $this->actingAs(User::factory()->create(['role' => $role]));
    Reservation::query()->delete();

    $today = now()->toDateString();
    $arrival = Reservation::factory()->create([
        'status' => ReservationStatus::Pending,
        'check_in_date' => $today,
        'check_out_date' => now()->addDays(2)->toDateString(),
    ]);
    $confirmedArrival = Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => $today,
        'check_out_date' => now()->addDays(3)->toDateString(),
    ]);
    Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDay()->toDateString(),
    ]);
    Reservation::factory()->create([
        'status' => ReservationStatus::Cancelled,
        'check_in_date' => $today,
    ]);

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.today_arrivals_count', 2)
            ->has('todayArrivals', 2)
            ->where('todayArrivals.0.id', $arrival->id)
            ->where('todayArrivals.1.id', $confirmedArrival->id)
            ->where('todayArrivals.0.room.room_number', $arrival->room->room_number)
            ->where('todayArrivals.0.guest.id', $arrival->guest_id));
})->with([UserRole::Admin, UserRole::SuperAdmin]);

test('dashboard shows current checked-in stays and excludes inactive historical reservations', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    Reservation::query()->delete();

    $today = now()->toDateString();
    $current = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => now()->subDay()->toDateString(),
        'check_out_date' => $today,
    ]);
    $ongoing = Reservation::factory()->create([
        'status' => ReservationStatus::CheckedIn,
        'check_in_date' => now()->subDays(2)->toDateString(),
        'check_out_date' => now()->addDay()->toDateString(),
    ]);
    Reservation::factory()->create([
        'status' => ReservationStatus::CheckedOut,
        'check_in_date' => now()->subDays(3)->toDateString(),
        'check_out_date' => $today,
    ]);
    Reservation::factory()->create([
        'status' => ReservationStatus::Cancelled,
        'check_in_date' => now()->subDay()->toDateString(),
        'check_out_date' => now()->addDay()->toDateString(),
    ]);
    Reservation::factory()->create([
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDay()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
    ]);

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.current_stays_count', 2)
            ->has('currentStays', 2)
            ->where('currentStays.0.id', $current->id)
            ->where('currentStays.1.id', $ongoing->id)
            ->where('todayDepartures.0.id', $current->id));
});

test('dashboard room status counts include every active operational status', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));
    Room::query()->delete();

    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Occupied, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Reserved, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Cleaning, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Maintenance, 'is_active' => true]);
    Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => false]);

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('roomOverview.available', 1)
            ->where('roomOverview.occupied', 1)
            ->where('roomOverview.reserved', 1)
            ->where('roomOverview.cleaning', 1)
            ->where('roomOverview.maintenance', 1));
});

test('today departures are correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Reservation::query()->delete();

    $today = now()->toDateString();
    $tomorrow = now()->addDay()->toDateString();

    // Checked-in guest checking out today (should match)
    $departureToday = Reservation::factory()->create([
        'check_out_date' => $today,
        'status' => ReservationStatus::CheckedIn,
    ]);
    // Confirmed guest with checkout today (not checked in, should not match departures)
    Reservation::factory()->create([
        'check_out_date' => $today,
        'status' => ReservationStatus::Confirmed,
    ]);
    // Checked-in guest with checkout tomorrow (should not match)
    Reservation::factory()->create([
        'check_out_date' => $tomorrow,
        'status' => ReservationStatus::CheckedIn,
    ]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.today_departures_count', 1)
            ->has('todayDepartures', 1)
            ->where('todayDepartures.0.id', $departureToday->id));
});

test('recent reservations are correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Reservation::query()->delete();

    // Create 7 reservations
    $reservations = Reservation::factory()->count(7)->create();

    $latest5 = Reservation::latest()->take(5)->pluck('id')->all();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('recentReservations', 5)
            ->where('recentReservations.0.id', $latest5[0])
            ->where('recentReservations.1.id', $latest5[1])
            ->where('recentReservations.2.id', $latest5[2])
            ->where('recentReservations.3.id', $latest5[3])
            ->where('recentReservations.4.id', $latest5[4]));
});

test('today payment total is correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Payment::query()->delete();

    $today = now()->toDateString();
    $yesterday = now()->subDay()->toDateString();
    $res = Reservation::factory()->create();

    // Paid payment today
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 1250.50,
        'payment_date' => $today,
        'status' => PaymentStatus::Paid,
    ]);
    // Another Paid payment today
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 2000.00,
        'payment_date' => $today,
        'status' => PaymentStatus::Paid,
    ]);
    // Refunded payment today (should not count in total)
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 500.00,
        'payment_date' => $today,
        'status' => PaymentStatus::Refunded,
    ]);
    // Paid payment yesterday (should not count in today total)
    Payment::factory()->create([
        'reservation_id' => $res->id,
        'amount' => 3000.00,
        'payment_date' => $yesterday,
        'status' => PaymentStatus::Paid,
    ]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.today_payments_total', 3250.50));
});

test('recent payments are correct', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]));

    Payment::query()->delete();

    $res = Reservation::factory()->create();

    // Create 7 paid payments
    for ($i = 1; $i <= 7; $i++) {
        Payment::factory()->create([
            'reservation_id' => $res->id,
            'amount' => 100 * $i,
            'status' => PaymentStatus::Paid,
            'created_at' => now()->addMinutes($i),
        ]);
    }

    $latest5 = Payment::where('status', PaymentStatus::Paid)->latest()->take(5)->pluck('id')->all();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('recentPayments', 5)
            ->where('recentPayments.0.id', $latest5[0])
            ->where('recentPayments.1.id', $latest5[1])
            ->where('recentPayments.2.id', $latest5[2])
            ->where('recentPayments.3.id', $latest5[3])
            ->where('recentPayments.4.id', $latest5[4]));
});
