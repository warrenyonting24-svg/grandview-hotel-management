<?php

use App\Models\Guest;
use App\Models\Room;
use App\Models\RoomType;
use App\Models\SystemSetting;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\ReservationBookingService;
use App\Services\RoomAvailabilityService;
use App\UserRole;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);

    $this->roomType = RoomType::firstOrCreate(
        ['slug' => 'deluxe'],
        ['name' => 'Deluxe Room', 'is_active' => true],
    );

    $this->room = Room::create([
        'room_number' => '101',
        'room_type_id' => $this->roomType->id,
        'room_type' => 'deluxe',
        'floor' => 1,
        'capacity' => 2,
        'price_per_night' => 5000.00,
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);

    $this->customer = User::factory()->create(['role' => UserRole::Customer]);
    $this->admin = User::factory()->create(['role' => UserRole::Administrator]);
    $this->guest = Guest::factory()->create();
});

it('calculates total server-side and prevents overlapping reservations', function () {
    $service = app(ReservationBookingService::class);
    $checkIn = now()->addDays(2)->toDateString();
    $checkOut = now()->addDays(5)->toDateString();

    $reservation = $service->book([
        'room_id' => $this->room->id,
        'guest_id' => $this->guest->id,
        'customer_id' => $this->customer->id,
        'check_in_date' => $checkIn,
        'check_out_date' => $checkOut,
        'adults' => 2,
        'children' => 0,
        'status' => ReservationStatus::Confirmed,
    ], $this->admin);

    expect($reservation->number_of_nights)->toBe(3)
        ->and((float) $reservation->total_amount)->toBe(15000.00)
        ->and($reservation->status)->toBe(ReservationStatus::Confirmed);

    // Overlapping range must fail
    expect(fn () => $service->book([
        'room_id' => $this->room->id,
        'guest_id' => $this->guest->id,
        'customer_id' => $this->customer->id,
        'check_in_date' => now()->addDays(3)->toDateString(),
        'check_out_date' => now()->addDays(6)->toDateString(),
        'adults' => 1,
        'status' => ReservationStatus::Pending,
    ], $this->customer))->toThrow(ValidationException::class);

    // Back-to-back checkout == next check-in is allowed
    $next = $service->book([
        'room_id' => $this->room->id,
        'guest_id' => $this->guest->id,
        'customer_id' => $this->customer->id,
        'check_in_date' => $checkOut,
        'check_out_date' => now()->addDays(7)->toDateString(),
        'adults' => 1,
        'status' => ReservationStatus::Pending,
    ], $this->customer);

    expect($next->number_of_nights)->toBe(2);
});

it('enforces room capacity and maintenance status', function () {
    $service = app(ReservationBookingService::class);

    expect(fn () => $service->book([
        'room_id' => $this->room->id,
        'guest_id' => $this->guest->id,
        'check_in_date' => now()->addDay()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
        'adults' => 2,
        'children' => 1,
    ], $this->customer))->toThrow(ValidationException::class);

    $this->room->update(['status' => RoomStatus::Maintenance]);
    $available = app(RoomAvailabilityService::class)->availableRooms(
        now()->addDay()->toDateString(),
        now()->addDays(2)->toDateString(),
    );

    expect($available)->toHaveCount(0);
});

it('enforces customer cancellation window and expires unpaid pending holds', function () {
    SystemSetting::setValue('cancellation_window_days', '2', 'booking');
    $service = app(ReservationBookingService::class);

    // Too close to check-in for customer cancellation
    $closeBooking = $service->book([
        'room_id' => $this->room->id,
        'guest_id' => $this->guest->id,
        'customer_id' => $this->customer->id,
        'check_in_date' => now()->addDay()->toDateString(),
        'check_out_date' => now()->addDays(2)->toDateString(),
        'adults' => 1,
        'status' => ReservationStatus::Confirmed,
    ], $this->admin);

    expect(fn () => $service->cancel($closeBooking, $this->customer, 'Change of plans', true))
        ->toThrow(ValidationException::class);

    // Pending hold with no payment expires when hold_expires_at is in the past
    $expiredBooking = $service->book([
        'room_id' => $this->room->id,
        'guest_id' => $this->guest->id,
        'customer_id' => $this->customer->id,
        'check_in_date' => now()->addDays(10)->toDateString(),
        'check_out_date' => now()->addDays(12)->toDateString(),
        'adults' => 1,
        'status' => ReservationStatus::Pending,
    ], $this->customer);

    $expiredBooking->update(['hold_expires_at' => now()->subHour()]);

    expect($service->expirePendingHolds())->toBe(1)
        ->and($expiredBooking->fresh()->status)->toBe(ReservationStatus::Cancelled);
});

it('creates pending payment verification when customer submits payment on booking', function () {
    $service = app(ReservationBookingService::class);

    $reservation = $service->book([
        'room_id' => $this->room->id,
        'guest_id' => $this->guest->id,
        'customer_id' => $this->customer->id,
        'check_in_date' => now()->addDays(5)->toDateString(),
        'check_out_date' => now()->addDays(7)->toDateString(),
        'adults' => 2,
        'status' => ReservationStatus::Pending,
    ], $this->customer, false, [
        'amount' => 10000.00,
        'payment_method' => PaymentMethod::GCash,
        'reference_number' => 'GCASH-123456',
        'requires_verification' => true,
    ]);

    expect($reservation->payments)->toHaveCount(1)
        ->and($reservation->payments->first()->status)->toBe(PaymentStatus::Pending)
        ->and($reservation->payments->first()->verification->status)->toBe('pending');
});
