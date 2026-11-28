<?php

use App\GuestIdType;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentStatus;
use App\ReservationStatus;
use App\Services\GuestService;
use App\UserRole;
use Inertia\Testing\AssertableInertia as Assert;

test('authorized staff can view guest profile with reservation stats and financials', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $guest = Guest::factory()->create();
    $room = Room::factory()->create(['price_per_night' => 3000]);

    $completed = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'status' => ReservationStatus::Completed,
        'check_in_date' => now()->subDays(10)->toDateString(),
        'check_out_date' => now()->subDays(8)->toDateString(),
        'number_of_nights' => 2,
        'total_amount' => 6000,
    ]);

    $upcoming = Reservation::factory()->create([
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
        'check_in_date' => now()->addDays(5)->toDateString(),
        'check_out_date' => now()->addDays(7)->toDateString(),
        'number_of_nights' => 2,
        'total_amount' => 6000,
    ]);

    Payment::factory()->create([
        'reservation_id' => $completed->id,
        'amount' => 6000,
        'status' => PaymentStatus::Paid,
    ]);

    Payment::factory()->create([
        'reservation_id' => $upcoming->id,
        'amount' => 2000,
        'status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($admin)
        ->get(route('guests.show', $guest))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guests/show')
            ->where('guest.id', $guest->id)
            ->where('stats.total_reservations', 2)
            ->where('stats.completed_count', 1)
            ->where('stats.upcoming_count', 1)
            ->where('financials.total_charges', fn ($val) => (float) $val === 12000.0)
            ->where('financials.total_paid', fn ($val) => (float) $val === 8000.0)
            ->where('financials.outstanding_balance', fn ($val) => (float) $val === 4000.0)
            ->where('canManage', true)
        );
});

test('guest search finds records by name, email, phone, and ID number', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $target = Guest::factory()->create([
        'first_name' => 'Alexander',
        'last_name' => 'Hamilton',
        'email' => 'alexander.hamilton@example.com',
        'phone' => '+1-555-839-2041',
        'id_type' => GuestIdType::Passport,
        'id_number' => 'PASS-HAM-777',
    ]);
    Guest::factory()->create(['first_name' => 'George', 'last_name' => 'Washington']);

    foreach (['Hamilton', 'alexander.hamilton@example.com', '839-2041', 'PASS-HAM-777'] as $term) {
        $this->actingAs($admin)
            ->get(route('guests.index', ['search' => $term]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('guests.data.0.id', $target->id)
                ->where('guests.total', 1)
            );
    }
});

test('guest service detects potential duplicates by email and phone', function () {
    $existing = Guest::factory()->create([
        'first_name' => 'Clara',
        'last_name' => 'Barton',
        'email' => 'clara.barton@example.com',
        'phone' => '+63 917 888 9999',
    ]);

    $service = app(GuestService::class);
    $duplicates = $service->findPotentialDuplicatesForInput([
        'first_name' => 'Clara',
        'last_name' => 'Barton',
        'email' => 'clara.barton@example.com',
    ]);

    expect($duplicates)->toHaveCount(1)
        ->and($duplicates->first()['guest']->id)->toBe($existing->id);
});
