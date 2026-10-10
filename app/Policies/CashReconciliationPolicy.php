<?php

namespace App\Policies;

use App\Models\CashReconciliation;
use App\Models\User;

class CashReconciliationPolicy
{
    /**
     * Determine whether the user can view any cash reconciliations.
     */
    public function viewAny(User $user): bool
    {
        return $user->can('cash.reconcile') || $user->can('reports.financial');
    }

    /**
     * Determine whether the user can view the cash reconciliation.
     */
    public function view(User $user, CashReconciliation $reconciliation): bool
    {
        return $user->can('cash.reconcile') || $user->can('reports.financial');
    }

    /**
     * Determine whether the user can create cash reconciliations.
     */
    public function create(User $user): bool
    {
        return $user->can('cash.reconcile');
    }

    /**
     * Determine whether the user can review or sign off on cash reconciliations.
     */
    public function review(User $user, CashReconciliation $reconciliation): bool
    {
        return $user->can('cash.reconcile');
    }
}
