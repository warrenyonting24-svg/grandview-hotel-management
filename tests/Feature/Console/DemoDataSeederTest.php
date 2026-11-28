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
        'staff@example.test',
        'guest@example.test',
        'admin@grandview.test',
        'staff@grandview.test',
        'customer@grandview.test',
        'sofia.ramirez@grandview.test',
        'daniel.cruz@grandview.test',
        'amelia.tan@grandview.test',
        'lucas.bennett@grandview.test',
        'maya.villanueva@grandview.test',
        'ethan.mendoza@grandview.test',
    ];
}

test('demo seeder creates the required hotel booking dataset', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    expect(User::query()->whereIn('email', demoUserEmails())->count())->toBe(12)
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

test('administrator demo account authenticates with documented credentials and holds expected role and permissions', function () {
    Artisan::call('db:seed', ['--class' => RolesAndPermissionsSeeder::class]);
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $admin = User::query()->where('email', 'admin@example.test')->firstOrFail();

    expect($admin->name)->toBe('Grandview Administrator')
        ->and($admin->role)->toBe(UserRole::Administrator)
        ->and($admin->is_active)->toBeTrue()
        ->and($admin->isAdministrator())->toBeTrue()
        ->and($admin->canAccessAdministrativeModules())->toBeTrue()
        ->and($admin->hasRole('administrator'))->toBeTrue()
        ->and($admin->can('staff.view'))->toBeTrue()
        ->and($admin->can('settings.update'))->toBeTrue()
        ->and(Hash::check(DemoDataSeeder::DEMO_PASSWORD, $admin->password))->toBeTrue();

    $response = $this->post(route('login.store'), [
        'email' => 'admin@example.test',
        'password' => DemoDataSeeder::DEMO_PASSWORD,
    ]);

    $this->assertAuthenticatedAs($admin);
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('demo user accounts remain idempotent and preserve passwords upon repeated seeding', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $admin = User::query()->where('email', 'admin@example.test')->firstOrFail();
    $staff = User::query()->where('email', 'staff@example.test')->firstOrFail();
    $customer = User::query()->where('email', 'guest@example.test')->firstOrFail();

    $originalAdminHash = $admin->password;
    $originalStaffHash = $staff->password;
    $originalCustomerHash = $customer->password;

    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $admin->refresh();
    $staff->refresh();
    $customer->refresh();

    expect($admin->password)->toBe($originalAdminHash)
        ->and($staff->password)->toBe($originalStaffHash)
        ->and($customer->password)->toBe($originalCustomerHash)
        ->and(User::query()->whereIn('email', demoUserEmails())->count())->toBe(12)
        ->and($admin->role)->toBe(UserRole::Administrator)
        ->and($staff->role)->toBe(UserRole::ReservationStaff)
        ->and($customer->role)->toBe(UserRole::Customer);

    foreach (demoUserEmails() as $email) {
        $user = User::query()->where('email', $email)->firstOrFail();
        expect(Hash::check(DemoDataSeeder::DEMO_PASSWORD, $user->password))->toBeTrue();
    }
});

test('custom passwords on demo accounts are not overwritten when re-seeding', function () {
    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $admin = User::query()->where('email', 'admin@example.test')->firstOrFail();
    $customHash = Hash::make('CustomDemoPassword!2026');
    $admin->password = $customHash;
    $admin->save();

    Artisan::call('db:seed', ['--class' => DemoDataSeeder::class]);

    $admin->refresh();

    expect($admin->password)->toBe($customHash)
        ->and(Hash::check('CustomDemoPassword!2026', $admin->password))->toBeTrue();
});
