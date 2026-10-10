<?php

namespace App\Policies;

use App\Models\Guest;
use App\Models\User;

class GuestPolicy
{
    /**
     * Determine whether the user can view any guests.
     */
    public function viewAny(User $user): bool
    {
        return $user->can('guests.view');
    }

    /**
     * Determine whether the user can view the guest profile.
     */
    public function view(User $user, Guest $guest): bool
    {
        return $user->can('guests.view');
    }

    /**
     * Determine whether the user can create guests.
     */
    public function create(User $user): bool
    {
        return $user->can('guests.create');
    }

    /**
     * Determine whether the user can update sensitive guest personal information.
     * Front desk and unauthorized staff MUST NOT update legal names, email, phone, ID number, etc.
     */
    public function update(User $user, Guest $guest): bool
    {
        return $user->can('guests.update');
    }

    /**
     * Determine whether the user can update operational stay details/notes for the guest.
     */
    public function updateStayDetails(User $user, Guest $guest): bool
    {
        return $user->can('guests.update')
            || $user->can('guests.update_stay_details')
            || $user->can('reservations.update');
    }

    /**
     * Determine whether the user can update the guest active/inactive status.
     */
    public function updateStatus(User $user, Guest $guest): bool
    {
        return $user->isSuperAdmin() || $user->can('staff.disable');
    }

    /**
     * Determine whether the user can merge guest records.
     */
    public function merge(User $user, Guest $guest): bool
    {
        return $user->can('guests.merge');
    }

    /**
     * Determine whether the user can delete the guest record.
     */
    public function delete(User $user, Guest $guest): bool
    {
        return $user->isSuperAdmin() || $user->can('guests.delete');
    }
}
