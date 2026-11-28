<?php

use App\Models\AuditLog;
use App\Models\User;
use App\Services\PermissionRegistry;
use App\UserRole;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
});

test('1 & 2. authorized administrator can update reservation staff role permissions and changes persist', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    $staffRole = Role::where('name', 'reservation_staff')->firstOrFail();

    $newPermissions = ['reservations.view', 'reservations.create', 'reservations.confirm', 'rooms.view'];

    $response = $this->actingAs($admin)->put(route('roles.update', $staffRole), [
        'name' => 'reservation_staff',
        'permissions' => $newPermissions,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('roles.index'));

    $staffRole->refresh();
    expect($staffRole->permissions->pluck('name')->all())
        ->toEqualCanonicalizing($newPermissions);
});

test('3. permission counts match actual database records with no inconsistent counters', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);

    $totalDbPermissions = Permission::where('guard_name', 'web')->count();
    expect($totalDbPermissions)->toBeGreaterThan(0);

    $registry = app(PermissionRegistry::class);
    expect($registry->getTotalPermissionsCount())->toBe($totalDbPermissions);

    $grouped = $registry->getGroupedPermissions();
    $flattenedGroupedCount = 0;
    foreach ($grouped as $perms) {
        $flattenedGroupedCount += count($perms);
    }

    expect($flattenedGroupedCount)->toBe($totalDbPermissions);

    $adminRole = Role::where('name', 'administrator')->firstOrFail();
    expect($adminRole->permissions()->count())->toBeLessThanOrEqual($totalDbPermissions);

    $this->actingAs($admin)->get(route('roles.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('roles/index')
            ->where('totalPermissionsCount', $totalDbPermissions)
        );

    $staffRole = Role::where('name', 'reservation_staff')->firstOrFail();

    $this->actingAs($admin)->get(route('roles.edit', $staffRole))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('roles/edit')
            ->where('totalPermissionsCount', $totalDbPermissions)
            ->has('groupedPermissions')
            ->has('permissionDescriptions')
        );
});

test('4. unauthorized user cannot modify a role', function () {
    $staff = User::factory()->create(['role' => UserRole::ReservationStaff, 'is_active' => true]);
    $targetRole = Role::where('name', 'reservation_staff')->firstOrFail();

    $this->actingAs($staff)->put(route('roles.update', $targetRole), [
        'name' => 'reservation_staff',
        'permissions' => ['reservations.view'],
    ])->assertForbidden();
});

test('5. an incorrect password prevents a sensitive action on the reservation staff role', function () {
    $admin = User::factory()->create([
        'role' => UserRole::Administrator,
        'password' => Hash::make('CorrectPassword123!'),
        'is_active' => true,
    ]);

    $staffRole = Role::where('name', 'reservation_staff')->firstOrFail();
    $originalPermissions = $staffRole->permissions()->pluck('name')->all();

    $response = $this->actingAs($admin)->put(route('roles.update', $staffRole), [
        'permissions' => ['reservations.view'],
        'password' => 'WrongPassword999!',
    ]);

    $response->assertSessionHasErrors('password');

    $staffRole->refresh();
    expect($staffRole->permissions()->pluck('name')->all())
        ->toEqualCanonicalizing($originalPermissions);

    expect(AuditLog::where('action', 'security.password_verification_failed')->exists())->toBeTrue();
});

test('6. expired or invalid email verification codes are rejected for sensitive actions', function () {
    $admin = User::factory()->create(['role' => UserRole::Administrator, 'is_active' => true]);
    $staffRole = Role::where('name', 'reservation_staff')->firstOrFail();

    Cache::put('sensitive_sec_code_'.$admin->id, [
        'hash' => Hash::make('654321'),
        'attempts' => 0,
        'expires_at' => now()->addMinutes(10)->timestamp,
    ], now()->addMinutes(10));

    $this->actingAs($admin)->put(route('roles.update', $staffRole), [
        'permissions' => ['reservations.view'],
        'verification_code' => '999999',
    ])->assertSessionHasErrors('verification_code');

    Cache::put('sensitive_sec_code_'.$admin->id, [
        'hash' => Hash::make('123456'),
        'attempts' => 0,
        'expires_at' => now()->subMinute()->timestamp,
    ], now()->addMinutes(10));

    $this->actingAs($admin)->put(route('roles.update', $staffRole), [
        'permissions' => ['reservations.view'],
        'verification_code' => '123456',
    ])->assertSessionHasErrors('verification_code');

    expect(AuditLog::where('action', 'security.email_verification_failed')->exists())->toBeTrue();
});

test('7. rate limiting prevents repeated verification attempts', function () {
    $admin = User::factory()->create([
        'role' => UserRole::Administrator,
        'password' => Hash::make('SuperSecret123!'),
        'is_active' => true,
    ]);
    $staffRole = Role::where('name', 'reservation_staff')->firstOrFail();

    RateLimiter::clear('sensitive_action:'.$admin->id);

    for ($i = 0; $i < 5; $i++) {
        $this->actingAs($admin)->put(route('roles.update', $staffRole), [
            'permissions' => ['reservations.view'],
            'password' => 'WrongPassword!',
        ]);
    }

    $responseThrottled = $this->actingAs($admin)->put(route('roles.update', $staffRole), [
        'permissions' => ['reservations.view'],
        'password' => 'SuperSecret123!',
    ]);

    expect($responseThrottled->status())->toBe(429);
    expect(AuditLog::where('action', 'security.verification_rate_limited')->exists())->toBeTrue();

    RateLimiter::clear('sensitive_action:'.$admin->id);
});

test('8. the last active administrator cannot be removed or deactivated', function () {
    User::where('role', UserRole::Administrator)->delete();

    $soleAdmin = User::factory()->create([
        'role' => UserRole::Administrator,
        'is_active' => true,
    ]);

    $responseDelete = $this->actingAs($soleAdmin)->delete(route('staff.destroy', $soleAdmin));
    expect($responseDelete->status())->toBe(422);
    expect(User::find($soleAdmin->id))->not->toBeNull();

    $this->actingAs($soleAdmin)
        ->patch(route('staff.status', $soleAdmin))
        ->assertSessionHasErrors('status');
    expect($soleAdmin->fresh()->is_active)->toBeTrue();

    $this->actingAs($soleAdmin)->patch(route('staff.update', $soleAdmin), [
        'name' => $soleAdmin->name,
        'email' => $soleAdmin->email,
        'role' => UserRole::ReservationStaff->value,
    ])->assertSessionHasErrors('role');
    expect($soleAdmin->fresh()->role)->toBe(UserRole::Administrator);
});

test('9. failed database transactions do not leave partially updated permissions', function () {
    $role = Role::where('name', 'reservation_staff')->firstOrFail();
    $initialPermissions = $role->permissions()->pluck('name')->all();

    try {
        DB::transaction(function () use ($role) {
            $role->syncPermissions(['rooms.view']);

            throw new RuntimeException('Simulated unexpected database failure');
        });
    } catch (Throwable) {
        // Expected
    }

    $role->refresh();
    expect($role->permissions()->pluck('name')->all())
        ->toEqualCanonicalizing($initialPermissions);
});

test('10. break-glass emergency recovery command restores Administrator access and system permissions', function () {
    $recoveryEmail = 'emergency.recovery@grandview.test';

    $this->artisan('hms:admin-recovery', [
        '--email' => $recoveryEmail,
        '--password' => 'EmergencyPass2026!',
        '--force' => true,
    ])->assertSuccessful();

    $recovered = User::where('email', $recoveryEmail)->first();
    expect($recovered)->not->toBeNull()
        ->and($recovered->role)->toBe(UserRole::Administrator)
        ->and($recovered->is_active)->toBeTrue()
        ->and($recovered->hasRole('administrator'))->toBeTrue()
        ->and(Hash::check('EmergencyPass2026!', $recovered->password))->toBeTrue();

    expect(AuditLog::where('action', 'admin.break_glass_recovery')->where('user_id', $recovered->id)->exists())->toBeTrue();
});
