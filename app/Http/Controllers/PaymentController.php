<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePaymentRequest;
use App\Models\Payment;
use App\Models\Reservation;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'payment_method' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'max:50'],
            'payment_date' => ['nullable', 'date'],
        ]);

        $payments = Payment::query()
            ->with(['reservation.guest', 'reservation.room'])
            ->search($filters['search'] ?? null)
            ->filterMethod($filters['payment_method'] ?? null)
            ->filterStatus($filters['status'] ?? null)
            ->filterDate($filters['payment_date'] ?? null)
            ->latest()
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('payments/index', [
            'payments' => $payments,
            'filters' => $filters,
            'methods' => PaymentMethod::cases(),
            'statuses' => PaymentStatus::cases(),
        ]);
    }

    public function create(Request $request): Response
    {
        $selectedReservationId = $request->query('reservation_id');

        $reservations = Reservation::query()
            ->with(['guest', 'room', 'payments'])
            ->where('status', '!=', ReservationStatus::Cancelled)
            ->latest()
            ->get()
            ->map(fn (Reservation $res) => [
                'id' => $res->id,
                'reservation_number' => $res->reservation_number,
                'guest' => [
                    'first_name' => $res->guest->first_name,
                    'last_name' => $res->guest->last_name,
                    'email' => $res->guest->email,
                    'phone' => $res->guest->phone,
                ],
                'room' => [
                    'room_number' => $res->room->room_number,
                    'room_type' => $res->room->room_type,
                ],
                'check_in_date' => $res->check_in_date->format('Y-m-d'),
                'check_out_date' => $res->check_out_date->format('Y-m-d'),
                'total_amount' => (float) $res->total_amount,
                'total_paid' => (float) $res->total_paid,
                'remaining_balance' => (float) $res->remaining_balance,
                'status' => $res->status->value,
            ]);

        return Inertia::render('payments/create', [
            'reservations' => $reservations,
            'selectedReservationId' => $selectedReservationId ? (int) $selectedReservationId : null,
            'methods' => PaymentMethod::cases(),
            'defaultPaymentDate' => now()->toDateString(),
        ]);
    }

    public function store(StorePaymentRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $payment = DB::transaction(function () use ($validated): Payment {
            $reservation = Reservation::query()
                ->whereKey($validated['reservation_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($reservation->status === ReservationStatus::Cancelled) {
                throw ValidationException::withMessages([
                    'reservation_id' => 'Cancelled reservations cannot accept new payments.',
                ]);
            }

            $amount = round((float) $validated['amount'], 2);

            if ($amount > $reservation->remaining_balance) {
                throw ValidationException::withMessages([
                    'amount' => 'Payment amount cannot exceed the remaining balance of ₱'.number_format($reservation->remaining_balance, 2).'.',
                ]);
            }

            return Payment::createWithGeneratedNumber([
                'reservation_id' => $reservation->id,
                'amount' => $amount,
                'payment_method' => $validated['payment_method'],
                'payment_date' => $validated['payment_date'],
                'status' => PaymentStatus::Paid,
                'reference_number' => $validated['reference_number'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);
        });

        return redirect()
            ->route('payments.show', $payment)
            ->with('success', 'Payment recorded successfully.');
    }

    public function show(Payment $payment): Response
    {
        $payment->load(['reservation.guest', 'reservation.room', 'reservation.payments']);

        $reservation = $payment->reservation;

        return Inertia::render('payments/show', [
            'payment' => $payment,
            'reservationSummary' => [
                'total' => (float) $reservation->total_amount,
                'paid' => (float) $reservation->total_paid,
                'remaining' => (float) $reservation->remaining_balance,
            ],
        ]);
    }
}
