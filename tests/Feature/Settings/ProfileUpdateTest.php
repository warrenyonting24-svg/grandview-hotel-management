<?php

use App\Models\User;
use App\UserRole;
use Illuminate\Http\UploadedFile;

test('profile page is displayed', function () {
    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $response = $this
        ->actingAs($user)
        ->get(route('profile.edit'));

    $response->assertOk();
});

test('customer profile page is displayed', function () {
    $user = User::factory()->create(['role' => UserRole::Customer]);

    $this->actingAs($user)
        ->get(route('profile.edit'))
        ->assertOk();
});

test('profile information can be updated', function () {
    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->email)->toBe('test@example.com');
    expect($user->email_verified_at)->toBeNull();
});

test('email verification status is unchanged when the email address is unchanged', function () {
    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => $user->email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->not->toBeNull();
});

test('user can delete their account', function () {
    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $response = $this
        ->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    $this->assertGuest();
    expect($user->fresh())->toBeNull();
});

test('account page is displayed', function () {
    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $response = $this
        ->actingAs($user)
        ->get(route('account.show'));

    $response->assertOk();
});

test('notifications page is displayed', function () {
    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $response = $this
        ->actingAs($user)
        ->get(route('notifications.edit'));

    $response->assertOk();
});

test('profile photo can be uploaded and removed', function () {
    Storage::fake('public');

    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $file = UploadedFile::fake()->image('avatar.jpg', 200, 200);

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => $user->name,
            'email' => $user->email,
            'avatar' => $file,
        ]);

    $response->assertSessionHasNoErrors()->assertRedirect(route('profile.edit'));
    $user->refresh();
    expect($user->avatar_path)->not->toBeNull();
    Storage::disk('public')->assertExists($user->avatar_path);

    // Remove avatar
    $removeResponse = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => $user->name,
            'email' => $user->email,
            'remove_avatar' => true,
        ]);

    $removeResponse->assertSessionHasNoErrors()->assertRedirect(route('profile.edit'));
    $user->refresh();
    expect($user->avatar_path)->toBeNull();
});

test('last super admin cannot delete their account', function () {
    // Ensure only one super admin exists
    User::where('role', UserRole::Administrator)->delete();
    $superAdmin = User::factory()->create(['role' => UserRole::Administrator]);

    $response = $this
        ->actingAs($superAdmin)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($superAdmin->fresh())->not->toBeNull();
});

test('correct password must be provided to delete account', function () {
    $user = User::factory()->create(['role' => UserRole::ReservationStaff]);

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'wrong-password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh())->not->toBeNull();
});
