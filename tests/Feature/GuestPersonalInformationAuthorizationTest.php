<?php

use App\GuestIdType;
use App\Models\Guest;
use App\Models\User;
use App\UserRole;

test('customers cannot view or modify any guest CRM profiles', function (): void {
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $guest = Guest::factory()->create(['first_name' => 'OriginalFirst']);

    $this->actingAs($customer)->get(route('guests.index'))->assertForbidden();
    $this->actingAs($customer)->get(route('guests.show', $guest))->assertForbidden();
    $this->actingAs($customer)->get(route('guests.edit', $guest))->assertForbidden();
    $this->actingAs($customer)->patch(route('guests.update', $guest), [
        'first_name' => 'HackedFirst',
        'last_name' => $guest->last_name,
        'is_active' => true,
    ])->assertForbidden();
    $this->actingAs($customer)->patch(route('guests.status', $guest), [
        'is_active' => false,
    ])->assertForbidden();

    expect($guest->fresh()->first_name)->toBe('OriginalFirst');
});

test('reservation staff can view, create, and update guest profiles but cannot disable them', function (): void {
    $staff = User::factory()->create(['role' => UserRole::ReservationStaff]);
    $guest = Guest::factory()->create(['first_name' => 'Alice', 'is_active' => true]);

    $this->actingAs($staff)->get(route('guests.show', $guest))->assertOk();
    $this->actingAs($staff)->get(route('guests.edit', $guest))->assertOk();

    $this->actingAs($staff)->patch(route('guests.update', $guest), [
        'first_name' => 'Alice',
        'last_name' => $guest->last_name,
        'notes' => 'Prefers quiet upper floor room.',
        'is_active' => true,
    ])->assertRedirect();

    expect($guest->fresh()->notes)->toBe('Prefers quiet upper floor room.');

    $this->actingAs($staff)->patch(route('guests.status', $guest), [
        'is_active' => false,
    ])->assertForbidden();

    expect($guest->fresh()->is_active)->toBeTrue();
});

test('administrator can update guest personal information and toggle active status', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Administrator]);
    $guest = Guest::factory()->create([
        'first_name' => 'Original',
        'last_name' => 'Guest',
        'id_type' => GuestIdType::Passport,
        'is_active' => true,
    ]);

    $this->actingAs($admin)->patch(route('guests.update', $guest), [
        'first_name' => 'Updated',
        'last_name' => 'Guest',
        'email' => 'updated.guest@example.com',
        'phone' => '+63 917 000 1234',
        'id_type' => GuestIdType::NationalId->value,
        'id_number' => 'NAT-98765',
        'is_active' => true,
    ])->assertRedirect(route('guests.show', $guest));

    expect($guest->fresh()->first_name)->toBe('Updated')
        ->and($guest->fresh()->id_type)->toBe(GuestIdType::NationalId);

    $this->actingAs($admin)->patch(route('guests.status', $guest), [
        'is_active' => false,
    ])->assertRedirect();

    expect($guest->fresh()->is_active)->toBeFalse();
});
