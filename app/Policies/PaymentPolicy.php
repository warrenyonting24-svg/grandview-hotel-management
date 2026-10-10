<?php

namespace App\Policies;

use App\Models\Payment;
use App\Models\User;

class PaymentPolicy
{
    /**
     * Determine whether the user can view any payments.
     */
    public function viewAny(User $user): bool
    {
        return $user->can('payment.view');
    }

    /**
     * Determine whether the user can view the payment.
     */
    public function view(User $user, Payment $payment): bool
    {
        return $user->can('payment.view');
    }

    /**
     * Determine whether the user can create payments.
     */
    public function create(User $user): bool
    {
        return $user->can('payment.create');
    }

    /**
     * Determine whether the user can verify the payment.
     */
    public function verify(User $user, Payment $payment): bool
    {
        return $user->can('payment.verify');
    }

    /**
     * Determine whether the user can refund the payment.
     */
    public function refund(User $user, Payment $payment): bool
    {
        $threshold = (float) config('hotel.refund_approval_threshold', 10000.00);

        if ((float) $payment->amount > $threshold) {
            return $user->can('payment.refund_high_value');
        }

        return $user->can('payment.refund');
    }

    /**
     * Determine whether the user can void the payment.
     */
    public function void(User $user, Payment $payment): bool
    {
        return $user->can('payment.refund');
    }
}
