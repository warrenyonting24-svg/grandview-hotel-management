<?php

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\UserRole;
use Database\Seeders\DemoDataSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

/**
 * @return list<string>
 */
function demoUserEmails(): array
{
    return [
        'admin@example.test',
        'admin@grandview.test',
        'guest@example.test',
        'customer@grandview.test',
        'sofia.ramirez@grandview.test',
        'daniel.cruz@grandview.test',
        'amelia.tan@grandview.test',
        'lucas.bennett@grandview.test',
        'maya.villanueva@grandview.test',
        'ethan.mendoza@grandview.test',
    ];
}

test('demo seeder creates the required hotel dataset', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    expect(User::query()->whereIn('email', demoUserEmails())->count())->toBe(10)
        ->and(User::query()->where('role', UserRole::Customer)->whereIn('email', demoUserEmails())->count())->toBe(8)
        ->and(Room::query()->whereIn('room_number', ['101', '102', '103', '104', '105', '201', '202', '203', '204', '205'])->count())->toBe(10)
        ->and(Room::query()->count())->toBe(45)
        ->and(Reservation::query()->where('notes', 'like', 'Demo seed:%')->count())->toBe(17)
        ->and(Payment::query()->where('notes', 'Demo seed payment.')->count())->toBe(15);
});

test('demo seeder is idempotent and keeps payments valid', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $reservations = Reservation::query()
        ->where('notes', 'like', 'Demo seed:%')
        ->with('payments')
        ->get();

    expect($reservations)->toHaveCount(17)
        ->and(Payment::query()->where('notes', 'Demo seed payment.')->count())->toBe(15)
        ->and($reservations->filter(fn (Reservation $reservation): bool => $reservation->total_paid > (float) $reservation->total_amount))->toBeEmpty()
        ->and(Reservation::query()->select('reservation_number')->groupBy('reservation_number')->havingRaw('count(*) > 1')->count())->toBe(0)
        ->and(Payment::query()->select('payment_number')->groupBy('payment_number')->havingRaw('count(*) > 1')->count())->toBe(0);
});

test('demo active reservations do not overlap on the same room', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $reservations = Reservation::query()
        ->where('notes', 'like', 'Demo seed:%')
        ->whereNot('status', ReservationStatus::Cancelled)
        ->get();

    $conflicts = 0;

    foreach ($reservations as $reservation) {
        $conflicts += $reservations
            ->where('room_id', $reservation->room_id)
            ->where('id', '>', $reservation->id)
            ->filter(fn (Reservation $other): bool => $reservation->check_in_date < $other->check_out_date
                && $reservation->check_out_date > $other->check_in_date)
            ->count();
    }

    expect($conflicts)->toBe(0);
});

test('super admin demo account authenticates with documented credentials and holds expected role and permissions', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);
    Artisan::call('db:seed', ['--class' => RolesAndPermissionsSeeder::class]);

    $superAdmin = User::query()->where('email', 'admin@example.test')->firstOrFail();

    expect($superAdmin->name)->toBe('Grandview Administrator')
        ->and($superAdmin->role)->toBe(UserRole::SuperAdmin)
        ->and($superAdmin->is_active)->toBeTrue()
        ->and($superAdmin->isSuperAdmin())->toBeTrue()
        ->and($superAdmin->canAccessAdministrativeModules())->toBeTrue()
        ->and($superAdmin->hasRole('super_admin'))->toBeTrue()
        ->and($superAdmin->can('manage staff'))->toBeTrue()
        ->and($superAdmin->can('manage settings'))->toBeTrue()
        ->and(Hash::check('GrandviewDemo!2026', $superAdmin->password))->toBeTrue();

    $response = $this->post(route('login.store'), [
        'email' => 'admin@example.test',
        'password' => 'GrandviewDemo!2026',
    ]);

    $this->assertAuthenticatedAs($superAdmin);
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('demo user accounts remain idempotent and preserve passwords upon repeated seeding', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $superAdmin = User::query()->where('email', 'admin@example.test')->firstOrFail();
    $admin = User::query()->where('email', 'admin@grandview.test')->firstOrFail();
    $customer = User::query()->where('email', 'guest@example.test')->firstOrFail();

    $originalSuperAdminHash = $superAdmin->password;
    $originalAdminHash = $admin->password;
    $originalCustomerHash = $customer->password;

    // Run seeder again
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $superAdmin->refresh();
    $admin->refresh();
    $customer->refresh();

    expect($superAdmin->password)->toBe($originalSuperAdminHash)
        ->and($admin->password)->toBe($originalAdminHash)
        ->and($customer->password)->toBe($originalCustomerHash)
        ->and(User::query()->whereIn('email', demoUserEmails())->count())->toBe(10)
        ->and($superAdmin->role)->toBe(UserRole::SuperAdmin)
        ->and($admin->role)->toBe(UserRole::Admin)
        ->and($customer->role)->toBe(UserRole::Customer);

    // Verify all 10 demo users can authenticate with the documented demo password
    foreach (demoUserEmails() as $email) {
        $user = User::query()->where('email', $email)->firstOrFail();
        expect(Hash::check('GrandviewDemo!2026', $user->password))->toBeTrue();
    }
});

test('custom passwords on demo accounts are not overwritten when re-seeding', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $superAdmin = User::query()->where('email', 'admin@example.test')->firstOrFail();
    $customHash = Hash::make('CustomDemoPassword!2026');
    $superAdmin->password = $customHash;
    $superAdmin->save();

    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $superAdmin->refresh();

    expect($superAdmin->password)->toBe($customHash)
        ->and(Hash::check('CustomDemoPassword!2026', $superAdmin->password))->toBeTrue();
});
