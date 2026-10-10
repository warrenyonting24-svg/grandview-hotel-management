<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\PaymentVerification;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\UserRole;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class PaymentVerificationController extends Controller
{
    /**
     * Display a listing of payment verifications.
     */
    public function index(Request $request): Response
    {
        $filters = $request->only([
            'search',
            'status',
            'payment_method',
            'verifier_id',
            'start_date',
            'end_date',
        ]);

        $query = PaymentVerification::query()
            ->with([
                'payment.recordedBy:id,name',
                'reservation.guest',
                'reservation.room',
                'reservation.customer',
                'verifiedBy:id,name,email,role',
                'auditLogs.user:id,name',
            ])
            ->latest('id');

        $query->filterStatus($filters['status'] ?? null);
        $query->filterMethod($filters['payment_method'] ?? null);
        $query->filterVerifier($filters['verifier_id'] ?? null);
        $query->filterDateRange($filters['start_date'] ?? null, $filters['end_date'] ?? null);
        $query->search($filters['search'] ?? null);

        $verifications = $query->paginate(15)->withQueryString();

        $verifiers = User::query()
            ->whereIn('role', [
                UserRole::SuperAdmin,
                UserRole::Admin,
                UserRole::Manager,
                UserRole::Finance,
                UserRole::FrontDesk,
            ])
            ->orderBy('name')
            ->get(['id', 'name', 'role']);

        // Calculate summary counts based on the active base query filters (method, reviewer, dates, search)
        $baseQuery = PaymentVerification::query();
        $baseQuery->filterMethod($filters['payment_method'] ?? null);
        $baseQuery->filterVerifier($filters['verifier_id'] ?? null);
        $baseQuery->filterDateRange($filters['start_date'] ?? null, $filters['end_date'] ?? null);
        $baseQuery->search($filters['search'] ?? null);

        $summaryCounts = [
            'all' => (clone $baseQuery)->count(),
            'pending' => (clone $baseQuery)->where('status', 'pending')->count(),
            'verified' => (clone $baseQuery)->where('status', 'verified')->count(),
            'rejected' => (clone $baseQuery)->where('status', 'rejected')->count(),
        ];

        $user = $request->user();
        $canVerify = $user && ($user->can('payment.verify') || in_array($user->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::Manager,
            UserRole::Finance,
            UserRole::FrontDesk,
        ], true));

        return Inertia::render('payments/verifications/index', [
            'verifications' => $verifications,
            'filters' => $filters,
            'paymentMethods' => PaymentMethod::cases(),
            'verifiers' => $verifiers,
            'summaryCounts' => $summaryCounts,
            'can' => [
                'verify' => $canVerify,
            ],
        ]);
    }

    /**
     * Approve and verify a payment.
     */
    public function approve(Request $request, PaymentVerification $verification): RedirectResponse
    {
        $user = $request->user();
        if (! $user || (! $user->can('payment.verify') && ! in_array($user->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::Manager,
            UserRole::Finance,
            UserRole::FrontDesk,
        ], true))) {
            abort(403, 'Unauthorized to verify payments.');
        }

        $result = DB::transaction(function () use ($verification, $user): string {
            // Lock record for update to prevent duplicate or conflicting operations
            $locked = PaymentVerification::query()
                ->whereKey($verification->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === 'verified') {
                return 'already_verified';
            }

            if ($locked->status === 'rejected') {
                return 'already_rejected';
            }

            $oldStatus = $locked->status;

            $locked->update([
                'status' => 'verified',
                'verified_by_user_id' => $user->id,
                'verified_at' => now(),
            ]);

            $payment = $locked->payment()->lockForUpdate()->first();
            if ($payment) {
                $payment->update([
                    'status' => PaymentStatus::Paid,
                ]);
            }

            $reservation = $locked->reservation()->lockForUpdate()->first();
            if ($reservation && $reservation->status === ReservationStatus::Pending) {
                $reservation->update([
                    'status' => ReservationStatus::Confirmed,
                ]);
            }

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'payment.verified',
                'auditable' => $locked,
                'description' => "Verified payment {$payment?->payment_number} for reservation {$locked->reservation?->reservation_number}",
                'old_values' => ['status' => $oldStatus],
                'new_values' => ['status' => 'verified', 'verified_by' => $user->name, 'verified_at' => now()->toIso8601String()],
                'metadata' => [
                    'payment_id' => $locked->payment_id,
                    'amount' => $payment?->amount,
                    'payment_method' => $payment?->payment_method?->value,
                ],
            ]);

            return 'verified';
        });

        if ($result === 'already_verified') {
            Inertia::flash('toast', [
                'type' => 'info',
                'message' => 'Payment has already been verified.',
            ]);
        } elseif ($result === 'already_rejected') {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'This payment record was already rejected and cannot be approved.',
            ]);
        } else {
            Inertia::flash('toast', [
                'type' => 'success',
                'message' => 'Payment has been successfully verified.',
            ]);
        }

        return back();
    }

    /**
     * Reject an invalid payment with a reason.
     */
    public function reject(Request $request, PaymentVerification $verification): RedirectResponse
    {
        $user = $request->user();
        if (! $user || (! $user->can('payment.verify') && ! in_array($user->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::Manager,
            UserRole::Finance,
            UserRole::FrontDesk,
        ], true))) {
            abort(403, 'Unauthorized to reject payment verifications.');
        }

        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'min:3', 'max:1000'],
        ]);

        $user = $request->user();

        $result = DB::transaction(function () use ($verification, $user, $validated): string {
            $locked = PaymentVerification::query()
                ->whereKey($verification->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === 'verified') {
                return 'already_verified';
            }

            if ($locked->status === 'rejected') {
                return 'already_rejected';
            }

            $oldStatus = $locked->status;

            $locked->update([
                'status' => 'rejected',
                'rejection_reason' => $validated['rejection_reason'],
                'verified_by_user_id' => $user->id,
                'verified_at' => now(),
            ]);

            $payment = $locked->payment()->lockForUpdate()->first();
            if ($payment) {
                $payment->update([
                    'status' => PaymentStatus::Rejected,
                ]);
            }

            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'payment.rejected',
                'auditable' => $locked,
                'description' => "Rejected payment {$payment?->payment_number}: {$validated['rejection_reason']}",
                'old_values' => ['status' => $oldStatus],
                'new_values' => [
                    'status' => 'rejected',
                    'rejection_reason' => $validated['rejection_reason'],
                    'verified_by' => $user->name,
                    'verified_at' => now()->toIso8601String(),
                ],
                'metadata' => [
                    'payment_id' => $locked->payment_id,
                    'amount' => $payment?->amount,
                    'rejection_reason' => $validated['rejection_reason'],
                ],
            ]);

            return 'rejected';
        });

        if ($result === 'already_verified') {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'This payment has already been verified and cannot be rejected.',
            ]);
        } elseif ($result === 'already_rejected') {
            Inertia::flash('toast', [
                'type' => 'info',
                'message' => 'Payment has already been rejected.',
            ]);
        } else {
            Inertia::flash('toast', [
                'type' => 'info',
                'message' => 'Payment has been rejected.',
            ]);
        }

        return back();
    }
}
