<?php

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\User;
use App\UserRole;
use Database\Seeders\DemoDataSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(function () {
    Artisan::call('db:seed', ['--class' => RolesAndPermissionsSeeder::class]);
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);
});

test('all 5 demo accounts authenticate with documented credentials and hold expected roles', function () {
    $accounts = [
        'admin@example.test' => [
            'name' => 'Grandview Administrator',
            'role' => UserRole::SuperAdmin,
            'spatie_role' => 'super_admin',
            'is_staff' => true,
        ],
        'manager@example.test' => [
            'name' => 'Victoria Sterling',
            'role' => UserRole::Manager,
            'spatie_role' => 'manager',
            'is_staff' => true,
        ],
        'frontdesk@example.test' => [
            'name' => 'Gabriel Ramos',
            'role' => UserRole::FrontDesk,
            'spatie_role' => 'front_desk',
            'is_staff' => true,
        ],
        'housekeeping@example.test' => [
            'name' => 'Elena Santos',
            'role' => UserRole::Housekeeping,
            'spatie_role' => 'housekeeping',
            'is_staff' => true,
        ],
        'guest@example.test' => [
            'name' => 'Julian Mercer',
            'role' => UserRole::Customer,
            'spatie_role' => 'customer',
            'is_staff' => false,
        ],
    ];

    foreach ($accounts as $email => $expected) {
        $user = User::query()->where('email', $email)->first();
        expect($user)->not->toBeNull("Account {$email} must exist in the database.")
            ->and($user->name)->toBe($expected['name'])
            ->and($user->role)->toBe($expected['role'])
            ->and($user->hasRole($expected['spatie_role']))->toBeTrue("Account {$email} must hold Spatie role {$expected['spatie_role']}.")
            ->and($user->is_active)->toBeTrue()
            ->and($user->email_verified_at)->not->toBeNull()
            ->and(Hash::check(DemoDataSeeder::DEMO_PASSWORD, $user->password))->toBeTrue();

        // Verify authentication via login endpoint
        $response = $this->post(route('login.store'), [
            'email' => $email,
            'password' => DemoDataSeeder::DEMO_PASSWORD,
        ]);

        $this->assertAuthenticatedAs($user);
        $this->post(route('logout'));
    }
});

test('role permissions and module authorizations are properly segmented', function () {
    $admin = User::query()->where('email', 'admin@example.test')->firstOrFail();
    $manager = User::query()->where('email', 'manager@example.test')->firstOrFail();
    $frontDesk = User::query()->where('email', 'frontdesk@example.test')->firstOrFail();
    $housekeeping = User::query()->where('email', 'housekeeping@example.test')->firstOrFail();
    $guest = User::query()->where('email', 'guest@example.test')->firstOrFail();

    // 1. Admin has administrative access
    expect($admin->can('staff.view'))->toBeTrue()
        ->and($admin->can('roles.view'))->toBeTrue()
        ->and($admin->can('night_audit.run'))->toBeTrue()
        ->and($admin->can('reservations.view'))->toBeTrue();

    // 2. Manager has operational and night audit access, but cannot delete roles
    expect($manager->can('night_audit.run'))->toBeTrue()
        ->and($manager->can('reports.view'))->toBeTrue()
        ->and($manager->can('staff.view'))->toBeTrue()
        ->and($manager->can('roles.delete'))->toBeFalse();

    // 3. Front Desk has reservations, checkin, checkout, but cannot access staff management or night audit run
    expect($frontDesk->can('reservations.view'))->toBeTrue()
        ->and($frontDesk->can('checkin.perform'))->toBeTrue()
        ->and($frontDesk->can('checkout.perform'))->toBeTrue()
        ->and($frontDesk->can('night_audit.run'))->toBeFalse()
        ->and($frontDesk->can('staff.create'))->toBeFalse();

    // 4. Housekeeping has rack view and status update, but cannot access check-in or finances
    expect($housekeeping->can('housekeeping.view'))->toBeTrue()
        ->and($housekeeping->can('housekeeping.status_update'))->toBeTrue()
        ->and($housekeeping->can('checkin.perform'))->toBeFalse()
        ->and($housekeeping->can('payment.create'))->toBeFalse();

    // 5. Guest has only customer-facing permissions
    expect($guest->can('reservations.view'))->toBeFalse()
        ->and($guest->can('staff.view'))->toBeFalse()
        ->and($guest->can('housekeeping.view'))->toBeFalse()
        ->and($guest->can('night_audit.view'))->toBeFalse();
});

test('guest cannot access staff and administrative routes', function () {
    $guest = User::query()->where('email', 'guest@example.test')->firstOrFail();

    $this->actingAs($guest)->get(route('reservations.index'))->assertForbidden();
    $this->actingAs($guest)->get(route('staff.index'))->assertForbidden();
    $this->actingAs($guest)->get(route('roles.index'))->assertForbidden();
    $this->actingAs($guest)->get(route('night-audit.index'))->assertForbidden();
    $this->actingAs($guest)->get(route('audit-logs.index'))->assertForbidden();
    $this->actingAs($guest)->get(route('checkinout.index'))->assertForbidden();
    $this->actingAs($guest)->get(route('payments.index'))->assertForbidden();
});

test('housekeeping cannot access check-in or staff routes', function () {
    $housekeeping = User::query()->where('email', 'housekeeping@example.test')->firstOrFail();

    $this->actingAs($housekeeping)->get(route('checkinout.index'))->assertForbidden();
    $this->actingAs($housekeeping)->get(route('staff.index'))->assertForbidden();
    $this->actingAs($housekeeping)->get(route('night-audit.index'))->assertForbidden();
    $this->actingAs($housekeeping)->get(route('roles.index'))->assertForbidden();
});

test('front desk cannot access staff management or roles routes', function () {
    $frontDesk = User::query()->where('email', 'frontdesk@example.test')->firstOrFail();

    $this->actingAs($frontDesk)->get(route('staff.index'))->assertForbidden();
    $this->actingAs($frontDesk)->get(route('roles.index'))->assertForbidden();
    $this->actingAs($frontDesk)->get(route('night-audit.create'))->assertForbidden();
});

test('guest cannot access another guest reservations in customer portal', function () {
    $guestUser = User::query()->where('email', 'guest@example.test')->firstOrFail();
    $otherCustomer = User::query()->where('email', 'customer@grandview.test')->firstOrFail();

    $otherReservation = Reservation::query()->where('customer_id', $otherCustomer->id)->firstOrFail();

    // Attempt to access another customer's reservation details is blocked (returns 404 to avoid enumeration)
    $response = $this->actingAs($guestUser)->get(route('customer.reservations.show', $otherReservation));
    $response->assertNotFound();

    // Attempt to view folio of another customer's reservation is blocked
    $response = $this->actingAs($guestUser)->get(route('customer.reservations.folio', $otherReservation));
    $response->assertNotFound();
});

test('customer portal correctly displays logged in guest reservations', function () {
    $guestUser = User::query()->where('email', 'guest@example.test')->firstOrFail();

    $myReservations = Reservation::query()->where('customer_id', $guestUser->id)->get();
    expect($myReservations)->not->toBeEmpty();

    $response = $this->actingAs($guestUser)->get(route('customer.reservations.index'));
    $response->assertOk();

    // Can access their own reservation details
    $myRes = $myReservations->first();
    $response = $this->actingAs($guestUser)->get(route('customer.reservations.show', $myRes));
    $response->assertOk();
});
