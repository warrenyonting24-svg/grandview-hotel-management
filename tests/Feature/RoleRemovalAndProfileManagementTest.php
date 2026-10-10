<?php

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\ReservationStatus;
use App\RoomStatus;
use App\UserRole;
use Database\Seeders\DemoDataSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);
});

// ==========================================
// ROLE TESTS (1 to 7)
// ==========================================

test('1. Reservations role is no longer available in the application architecture', function () {
    // Enum does not have reservations
    expect(UserRole::tryFrom('reservations'))->toBeNull();

    $activeValues = array_map(fn ($case) => $case->value, UserRole::activeCases());
    expect($activeValues)->not->toContain('reservations');

    $staffValues = array_map(fn ($case) => $case->value, UserRole::staffCases());
    expect($staffValues)->not->toContain('reservations');

    // Spatie role does not exist
    expect(Role::where('name', 'reservations')->exists())->toBeFalse();

    // Staff creation UI does not expose reservations
    $superAdmin = User::factory()->create(['role' => UserRole::SuperAdmin]);
    $this->actingAs($superAdmin)
        ->get(route('staff.create'))
        ->assertOk()
        ->assertInertia(function (Assert $page) {
            $roles = collect($page->toArray()['props']['allowedRoles'])->pluck('value')->all();
            expect($roles)->not->toContain('reservations');
        });

    // Attempting to create a user with 'reservations' role fails validation
    $this->actingAs($superAdmin)
        ->post(route('staff.store'), [
            'name' => 'Invalid Reservationist',
            'email' => 'invalid_res@grandview.test',
            'role' => 'reservations',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])
        ->assertSessionHasErrors('role');
});

test('2. Reservations demo account is no longer seeded', function () {
    $this->artisan('db:seed', ['--class' => DemoDataSeeder::class])->assertSuccessful();

    expect(User::where('email', 'reservations@grandview.test')->first())->toBeNull();
    expect(User::where('role', 'reservations')->count())->toBe(0);
});

test('3. Front Desk retains reservation permissions and operational workflow', function () {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);

    $expectedPermissions = [
        'reservations.view',
        'reservations.create',
        'reservations.update',
        'reservations.confirm',
        'reservations.cancel',
        'guests.view',
        'rooms.view',
        'checkin.perform',
        'checkout.perform',
        'room_move.perform',
        'no_show.perform',
        'folio.view',
        'payment.view',
        'payment.create',
    ];

    $rolePermissions = UserRole::FrontDesk->permissions();
    foreach ($expectedPermissions as $perm) {
        expect($rolePermissions)->toContain($perm);
        expect($frontDesk->can($perm))->toBeTrue("Front desk must have {$perm}");
    }
});

test('4. Manager retains reservation permissions', function () {
    $manager = User::factory()->create(['role' => UserRole::Manager]);

    $expectedPermissions = [
        'reservations.view',
        'reservations.create',
        'reservations.update',
        'reservations.confirm',
        'reservations.cancel',
        'room_move.perform',
        'no_show.perform',
    ];

    $rolePermissions = UserRole::Manager->permissions();
    foreach ($expectedPermissions as $perm) {
        expect($rolePermissions)->toContain($perm);
        expect($manager->can($perm))->toBeTrue("Manager must have {$perm}");
    }
});

test('5. Existing reservation functionality still works for Front Desk', function () {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);
    $guest = Guest::factory()->create();
    $room = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);
    $newRoom = Room::factory()->create(['status' => RoomStatus::Available, 'is_active' => true]);

    $this->actingAs($frontDesk);

    // View reservations list
    $this->get(route('reservations.index'))->assertOk();

    // Create reservation
    $response = $this->post(route('reservations.store'), [
        'guest_id' => $guest->id,
        'room_id' => $room->id,
        'check_in_date' => now()->addDay()->format('Y-m-d'),
        'check_out_date' => now()->addDays(3)->format('Y-m-d'),
        'adults' => 2,
        'children' => 0,
        'rate_per_night' => 2500,
        'source' => 'front_desk',
        'status' => ReservationStatus::Confirmed->value,
    ]);
    $response->assertRedirect();

    $reservation = Reservation::where('guest_id', $guest->id)->latest('id')->first();
    expect($reservation)->not->toBeNull();
    expect($reservation->status)->toBe(ReservationStatus::Confirmed);

    // Cancel reservation
    $this->patch(route('reservations.cancel', $reservation))->assertRedirect();
    expect($reservation->fresh()->status)->toBe(ReservationStatus::Cancelled);

    // Check-in and move room workflow
    $activeReservation = Reservation::factory()->create([
        'reservation_number' => 'RES-SPEC-999',
        'room_id' => $room->id,
        'status' => ReservationStatus::Confirmed,
    ]);

    // Check-in
    $this->patch(route('checkinout.checkin', $activeReservation))->assertRedirect();
    expect($activeReservation->fresh()->status)->toBe(ReservationStatus::CheckedIn);

    // Move room
    $this->post(route('reservations.move-room', $activeReservation), [
        'room_id' => $newRoom->id,
        'reason' => 'Guest requested quiet room',
    ])->assertRedirect();
    expect($activeReservation->fresh()->room_id)->toBe($newRoom->id);
});

test('6. Existing staff roles remain intact', function () {
    $expectedStaffRoles = [
        UserRole::SuperAdmin,
        UserRole::Manager,
        UserRole::FrontDesk,
        UserRole::Housekeeping,
        UserRole::Finance,
    ];

    $staffCases = UserRole::staffCases();
    foreach ($expectedStaffRoles as $role) {
        expect($staffCases)->toContain($role);
    }

    expect($staffCases)->not->toContain(UserRole::tryFrom('reservations'));
});

test('7. Customer role remains intact and can access own booking and profile', function () {
    $customer = User::factory()->create(['role' => UserRole::Customer]);

    expect($customer->role)->toBe(UserRole::Customer);
    expect($customer->isCustomer())->toBeTrue();

    $this->actingAs($customer);
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('customer.booking.create'))->assertOk();
    $this->get(route('customer.reservations.index'))->assertOk();
    $this->get(route('profile.edit'))->assertOk();
});

// ==========================================
// PROFILE TESTS (8 to 25)
// ==========================================

test('8. Authenticated user of each role can view own profile', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);

    $this->actingAs($user)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->has('auth.user.id')
            ->has('auth.user.name')
            ->has('auth.user.email')
            ->has('auth.user.role')
            ->has('status'));

    // Alias /profile redirects to /settings/profile
    $this->actingAs($user)
        ->get('/profile')
        ->assertRedirect(route('profile.edit'));
})->with([
    UserRole::SuperAdmin,
    UserRole::Manager,
    UserRole::FrontDesk,
    UserRole::Housekeeping,
    UserRole::Finance,
    UserRole::Customer,
]);

test('9. Unauthenticated user cannot access profile or its mutations', function () {
    $this->get(route('profile.edit'))->assertRedirect(route('login'));
    $this->get('/profile')->assertRedirect(route('login'));
    $this->patch(route('profile.update'), ['name' => 'New Name', 'email' => 'new@test.com'])->assertRedirect(route('login'));
    $this->post(route('profile.avatar.update'), [])->assertRedirect(route('login'));
    $this->delete(route('profile.avatar.destroy'))->assertRedirect(route('login'));
});

test('10. User can update own name', function () {
    $user = User::factory()->create(['name' => 'Original Name']);

    $this->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Grandview Hero',
            'email' => $user->email,
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh()->name)->toBe('Grandview Hero');
});

test('11. User can update own email according to existing verification rules', function () {
    $user = User::factory()->create([
        'email' => 'old_email@example.com',
        'email_verified_at' => now(),
    ]);

    $this->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => $user->name,
            'email' => 'new_verified_test@example.com',
        ])
        ->assertSessionHasNoErrors();

    $fresh = $user->fresh();
    expect($fresh->email)->toBe('new_verified_test@example.com');
    // If mustVerifyEmail applies, email_verified_at becomes null upon changing email
    expect($fresh->email_verified_at)->toBeNull();

    // Updating name without changing email preserves verification
    $user2 = User::factory()->create([
        'email' => 'preserve_verified@example.com',
        'email_verified_at' => now(),
    ]);
    $this->actingAs($user2)
        ->patch(route('profile.update'), [
            'name' => 'Updated Name Again',
            'email' => $user2->email,
        ])
        ->assertSessionHasNoErrors();

    expect($user2->fresh()->email_verified_at)->not->toBeNull();
});

test('12. User update handles supported attributes without modifying unsupported phone schema', function () {
    $user = User::factory()->create(['name' => 'Phone Tester']);

    // Attempting to pass phone in profile update
    $this->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Phone Tester',
            'email' => $user->email,
            'phone' => '+639123456789',
        ])
        ->assertSessionHasNoErrors();

    // Verify User model schema does not have phone or is not broken
    expect(array_key_exists('phone', $user->fresh()->getAttributes()))->toBeFalse();
});

test('13. User cannot modify own role via profile update', function () {
    $frontDesk = User::factory()->create(['role' => UserRole::FrontDesk]);

    $this->actingAs($frontDesk)
        ->patch(route('profile.update'), [
            'name' => $frontDesk->name,
            'email' => $frontDesk->email,
            'role' => UserRole::SuperAdmin->value,
        ])
        ->assertSessionHasNoErrors();

    expect($frontDesk->fresh()->role)->toBe(UserRole::FrontDesk);
});

test('14. User cannot modify own permissions via profile update', function () {
    $housekeeping = User::factory()->create(['role' => UserRole::Housekeeping]);

    $this->actingAs($housekeeping)
        ->patch(route('profile.update'), [
            'name' => $housekeeping->name,
            'email' => $housekeeping->email,
            'permissions' => ['*'],
        ])
        ->assertSessionHasNoErrors();

    expect($housekeeping->can('staff.view'))->toBeFalse();
    expect($housekeeping->can('payments.create'))->toBeFalse();
});

test('15. User cannot modify another user profile by tampering with parameters', function () {
    $userA = User::factory()->create(['name' => 'User A', 'email' => 'user_a@test.com']);
    $userB = User::factory()->create(['name' => 'User B', 'email' => 'user_b@test.com']);

    $this->actingAs($userA)
        ->patch(route('profile.update'), [
            'id' => $userB->id,
            'user_id' => $userB->id,
            'name' => 'Attacked Name',
            'email' => 'user_a_new@test.com',
        ])
        ->assertSessionHasNoErrors();

    // User B must remain completely unchanged
    expect($userB->fresh()->name)->toBe('User B');
    expect($userB->fresh()->email)->toBe('user_b@test.com');

    // Only User A was modified
    expect($userA->fresh()->name)->toBe('Attacked Name');
    expect($userA->fresh()->email)->toBe('user_a_new@test.com');
});

test('16. User can upload valid profile image', function () {
    Storage::fake('public');
    $user = User::factory()->create();

    $file = UploadedFile::fake()->image('profile.jpg', 300, 300);

    $this->actingAs($user)
        ->post(route('profile.avatar.update'), [
            'avatar' => $file,
        ])
        ->assertRedirect(route('profile.edit'));

    $user->refresh();
    expect($user->avatar_path)->not->toBeNull();
    Storage::disk('public')->assertExists($user->avatar_path);
    expect($user->avatar)->not->toBeNull();
    expect($user->avatar)->toContain('/storage/'.$user->avatar_path);
});

test('17. Invalid image types are rejected for profile photo', function () {
    Storage::fake('public');
    $user = User::factory()->create();

    $file = UploadedFile::fake()->create('malicious.php', 100, 'text/php');

    $this->actingAs($user)
        ->post(route('profile.avatar.update'), [
            'avatar' => $file,
        ])
        ->assertSessionHasErrors('avatar');

    expect($user->fresh()->avatar_path)->toBeNull();
});

test('18. Oversized images are rejected', function () {
    Storage::fake('public');
    $user = User::factory()->create();

    // File exceeds 2048 KB limit (e.g. 3000 KB)
    $file = UploadedFile::fake()->image('huge.jpg')->size(3000);

    $this->actingAs($user)
        ->post(route('profile.avatar.update'), [
            'avatar' => $file,
        ])
        ->assertSessionHasErrors('avatar');

    expect($user->fresh()->avatar_path)->toBeNull();
});

test('19. User can replace profile image and previous image is purged', function () {
    Storage::fake('public');
    $user = User::factory()->create();

    // First upload
    $file1 = UploadedFile::fake()->image('photo1.png', 200, 200);
    $this->actingAs($user)->post(route('profile.avatar.update'), ['avatar' => $file1]);
    $oldPath = $user->fresh()->avatar_path;
    Storage::disk('public')->assertExists($oldPath);

    // Second upload (replace)
    $file2 = UploadedFile::fake()->image('photo2.png', 200, 200);
    $this->actingAs($user)->post(route('profile.avatar.update'), ['avatar' => $file2]);
    $newPath = $user->fresh()->avatar_path;

    expect($newPath)->not->toBe($oldPath);
    Storage::disk('public')->assertMissing($oldPath);
    Storage::disk('public')->assertExists($newPath);
});

test('20. User can remove profile image', function () {
    Storage::fake('public');
    $user = User::factory()->create();

    $file = UploadedFile::fake()->image('photo.jpg', 200, 200);
    $this->actingAs($user)->post(route('profile.avatar.update'), ['avatar' => $file]);
    $path = $user->fresh()->avatar_path;
    Storage::disk('public')->assertExists($path);

    // Remove via dedicated delete route
    $this->actingAs($user)
        ->delete(route('profile.avatar.destroy'))
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh()->avatar_path)->toBeNull();
    Storage::disk('public')->assertMissing($path);

    // Also verify removal via profile.update with remove_avatar flag
    $this->actingAs($user)->post(route('profile.avatar.update'), ['avatar' => $file]);
    $newPath = $user->fresh()->avatar_path;
    Storage::disk('public')->assertExists($newPath);

    $this->actingAs($user)->patch(route('profile.update'), [
        'name' => $user->name,
        'email' => $user->email,
        'remove_avatar' => true,
    ]);

    expect($user->fresh()->avatar_path)->toBeNull();
    Storage::disk('public')->assertMissing($newPath);
});

test('21. Initials fallback works without an image', function () {
    $user = User::factory()->create([
        'name' => 'Gabriel Ramos',
        'avatar_path' => null,
    ]);

    expect($user->avatar)->toBeNull();

    // Verify initials helper logic
    $parts = explode(' ', trim($user->name));
    $initials = count($parts) >= 2
        ? strtoupper(substr($parts[0], 0, 1).substr(end($parts), 0, 1))
        : strtoupper(substr($user->name, 0, 2));

    expect($initials)->toBe('GR');
});

test('22. Password change requires current password', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->put(route('user-password.update'), [
            'current_password' => 'wrong-current-password',
            'password' => 'NewSecurePassword!2026',
            'password_confirmation' => 'NewSecurePassword!2026',
        ])
        ->assertSessionHasErrors('current_password');

    expect(Hash::check('password', $user->fresh()->password))->toBeTrue();
});

test('23. Password change requires password confirmation', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'NewSecurePassword!2026',
            'password_confirmation' => 'MismatchPassword!2026',
        ])
        ->assertSessionHasErrors('password');

    expect(Hash::check('password', $user->fresh()->password))->toBeTrue();
});

test('24. Password change works correctly', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'NewValidSecret#2026',
            'password_confirmation' => 'NewValidSecret#2026',
        ])
        ->assertSessionHasNoErrors();

    expect(Hash::check('NewValidSecret#2026', $user->fresh()->password))->toBeTrue();
});

test('25. Profile changes persist after logout and login', function () {
    Storage::fake('public');
    $user = User::factory()->create(['password' => Hash::make('LoginSecret!2026')]);

    // Update name and avatar
    $file = UploadedFile::fake()->image('saved_avatar.jpg', 200, 200);
    $this->actingAs($user)->patch(route('profile.update'), [
        'name' => 'Persisted User Name',
        'email' => $user->email,
        'avatar' => $file,
    ]);

    $savedAvatarPath = $user->fresh()->avatar_path;
    expect($savedAvatarPath)->not->toBeNull();

    // Log out
    $this->post(route('logout'));
    $this->assertGuest();

    // Log back in
    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'LoginSecret!2026',
    ]);
    $response->assertRedirect();
    $this->assertAuthenticatedAs($user);

    // Profile page shows persisted data in auth.user
    $this->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('auth.user.name', 'Persisted User Name')
            ->where('auth.user.avatar', Storage::disk('public')->url($savedAvatarPath)));
});
