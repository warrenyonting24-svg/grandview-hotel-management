<?php

use App\Mail\ContactInquiryMail;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomType;
use App\Models\SystemSetting;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);

    $this->roomType = RoomType::firstOrCreate(
        ['slug' => 'deluxe'],
        ['name' => 'Deluxe Room', 'is_active' => true],
    );

    $this->room = Room::create([
        'room_number' => '201',
        'room_type_id' => $this->roomType->id,
        'room_type' => 'deluxe',
        'floor' => 2,
        'capacity' => 2,
        'price_per_night' => 4500.00,
        'status' => RoomStatus::Available,
        'is_active' => true,
    ]);

    $this->admin = User::factory()->create(['role' => UserRole::Administrator]);
    $this->staff = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $this->customer = User::factory()->create(['role' => UserRole::Customer]);
});

it('serves all public hotel pages and sends contact inquiries', function () {
    Mail::fake();

    $this->get('/')->assertOk();
    $this->get('/about')->assertOk();
    $this->get('/rooms')->assertOk();
    $this->get('/rooms/deluxe')->assertOk();
    $this->get('/availability')->assertOk();
    $this->get('/contact')->assertOk();

    SystemSetting::setValue('contact_email', 'reservations@grandview.test', 'contact');

    $this->post('/contact', [
        'name' => 'Maria Clara',
        'email' => 'maria@example.com',
        'subject' => 'Group Inquiry',
        'message' => 'Hello, I would like to inquire about booking 3 rooms next month.',
    ])->assertRedirect();

    Mail::assertSent(ContactInquiryMail::class);
});

it('redirects users to role-appropriate dashboards after login', function () {
    $this->post('/login', [
        'email' => $this->customer->email,
        'password' => 'password',
    ])->assertRedirect('/account');

    $this->post('/logout');

    $this->post('/login', [
        'email' => $this->staff->email,
        'password' => 'password',
    ])->assertRedirect('/dashboard');
});

it('completes the full customer booking, payment verification, confirmation, and cancellation workflow', function () {
    Storage::fake('local');

    $checkIn = now()->addDays(5)->toDateString();
    $checkOut = now()->addDays(8)->toDateString();

    // 1. Customer submits booking with payment proof
    $this->actingAs($this->customer)
        ->post('/book', [
            'room_id' => $this->room->id,
            'check_in_date' => $checkIn,
            'check_out_date' => $checkOut,
            'adults' => 2,
            'children' => 0,
            'guest_first_name' => 'Julian',
            'guest_last_name' => 'Mercer',
            'guest_email' => $this->customer->email,
            'payment_method' => PaymentMethod::GCash->value,
            'reference_number' => 'GCASH-998877',
            'proof' => UploadedFile::fake()->image('receipt.jpg'),
        ])
        ->assertRedirect();

    $reservation = Reservation::latest('id')->first();
    expect($reservation)->not->toBeNull()
        ->and($reservation->status)->toBe(ReservationStatus::Pending)
        ->and((float) $reservation->total_amount)->toBe(13500.00)
        ->and($reservation->customer_id)->toBe($this->customer->id);

    $verification = PaymentVerification::where('reservation_id', $reservation->id)->first();
    expect($verification)->not->toBeNull()
        ->and($verification->status)->toBe('pending');

    // 2. Overlapping booking attempt for same room & dates is rejected
    $otherCustomer = User::factory()->create(['role' => UserRole::Customer]);
    $this->actingAs($otherCustomer)
        ->post('/book', [
            'room_id' => $this->room->id,
            'check_in_date' => $checkIn,
            'check_out_date' => $checkOut,
            'adults' => 1,
            'guest_first_name' => 'Other',
            'guest_last_name' => 'Guest',
            'payment_method' => PaymentMethod::Cash->value,
        ])
        ->assertSessionHasErrors('room_id');

    // 3. Reservation staff approves payment verification and confirms reservation
    $this->actingAs($this->staff)
        ->post("/payment-verifications/{$verification->id}/approve")
        ->assertRedirect();

    expect($verification->fresh()->status)->toBe('verified')
        ->and($verification->payment->fresh()->status)->toBe(PaymentStatus::Paid);

    $this->actingAs($this->staff)
        ->patch("/reservations/{$reservation->id}/approve")
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Confirmed);

    // 4. Customer can view confirmation and cancel within allowed window (>= 2 days before check-in)
    $this->actingAs($this->customer)
        ->get("/account/reservations/{$reservation->id}")
        ->assertOk();

    $this->actingAs($this->customer)
        ->post("/account/reservations/{$reservation->id}/cancel", [
            'reason' => 'Trip rescheduled',
        ])
        ->assertRedirect();

    expect($reservation->fresh()->status)->toBe(ReservationStatus::Cancelled);
});

it('enforces strict role and permission boundaries across the 3 roles', function () {
    // Customer cannot access staff/admin areas
    $this->actingAs($this->customer)->get('/dashboard')->assertRedirect('/account');
    $this->actingAs($this->customer)->get('/reservations')->assertForbidden();
    $this->actingAs($this->customer)->get('/admin/settings')->assertForbidden();
    $this->actingAs($this->customer)->get('/staff')->assertForbidden();
    $this->actingAs($this->customer)->get('/roles')->assertForbidden();

    // Reservation Staff can access operational pages but NOT admin-only pages
    $this->actingAs($this->staff)->get('/dashboard')->assertOk();
    $this->actingAs($this->staff)->get('/reservations')->assertOk();
    $this->actingAs($this->staff)->get('/admin/availability')->assertOk();
    $this->actingAs($this->staff)->get('/admin/room-types')->assertOk();
    $this->actingAs($this->staff)->get('/staff')->assertForbidden();
    $this->actingAs($this->staff)->get('/roles')->assertForbidden();
    $this->actingAs($this->staff)->get('/admin/settings')->assertForbidden();
    $this->actingAs($this->staff)->get('/audit-logs')->assertForbidden();

    // Administrator has full access
    $this->actingAs($this->admin)->get('/dashboard')->assertOk();
    $this->actingAs($this->admin)->get('/admin/room-types')->assertOk();
    $this->actingAs($this->admin)->get('/admin/availability')->assertOk();
    $this->actingAs($this->admin)->get('/admin/settings')->assertOk();
    $this->actingAs($this->admin)->get('/staff')->assertOk();
    $this->actingAs($this->admin)->get('/roles')->assertOk();
    $this->actingAs($this->admin)->get('/audit-logs')->assertOk();
});

it('prevents deactivating the last active administrator', function () {
    // Only $this->admin is active Administrator
    $this->actingAs($this->admin)
        ->patch("/staff/{$this->admin->id}/status")
        ->assertSessionHasErrors('status');

    expect($this->admin->fresh()->is_active)->toBeTrue();
});
