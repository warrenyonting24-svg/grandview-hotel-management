<?php

namespace App\Policies;

use App\Models\Guest;
use App\Models\User;

class GuestPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('customers.view');
    }

    public function view(User $user, Guest $guest): bool
    {
        return $user->can('customers.view');
    }

    public function create(User $user): bool
    {
        return $user->can('customers.create');
    }

    public function update(User $user, Guest $guest): bool
    {
        return $user->can('customers.update');
    }

    public function updateStayDetails(User $user, Guest $guest): bool
    {
        return $user->can('customers.update') || $user->can('reservations.update');
    }

    public function updateStatus(User $user, Guest $guest): bool
    {
        return $user->isAdministrator() || $user->can('customers.disable');
    }

    public function delete(User $user, Guest $guest): bool
    {
        return $user->isAdministrator() || $user->can('customers.disable');
    }
}
