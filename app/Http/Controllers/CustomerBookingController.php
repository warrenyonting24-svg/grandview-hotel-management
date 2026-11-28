<?php

namespace App\Http\Controllers;

use App\GuestIdType;
use App\Http\Requests\StoreCustomerBookingRequest;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\SystemSetting;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\Services\ReservationBookingService;
use App\Services\RoomAvailabilityService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CustomerBookingController extends Controller
{
    public function __construct(
        private RoomAvailabilityService $roomAvailability,
        private ReservationBookingService $bookingService,
    ) {}

    /**
     * Customer dashboard showing active/upcoming reservation and booking summary.
     */
    public function dashboard(Request $request): Response
    {
        $user = $request->user();
        $today = Carbon::today()->toDateString();

        $primaryReservation = $user->reservations()
            ->with(['guest', 'room', 'payments.verification'])
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Pending])
            ->whereDate('check_out_date', '>=', $today)
            ->orderBy('check_in_date')
            ->orderBy('id')
            ->first();

        $primaryReservation?->append([
            'total_charges',
            'total_paid',
            'remaining_balance',
            'payment_status',
        ]);

        $recentReservations = $user->reservations()
            ->with(['room', 'payments'])
            ->latest('check_in_date')
            ->latest('id')
            ->take(6)
            ->get();
        $recentReservations->each->append(['total_paid', 'remaining_balance', 'payment_status']);

        $counts = [
            'total' => $user->reservations()->count(),
            'pending' => $user->reservations()->where('status', ReservationStatus::Pending)->count(),
            'confirmed' => $user->reservations()->where('status', ReservationStatus::Confirmed)->count(),
            'completed' => $user->reservations()->where('status', ReservationStatus::Completed)->count(),
        ];

        $stayPhase = 'none';
        if ($primaryReservation) {
            $checkInStr = Carbon::parse((string) $primaryReservation->check_in_date)->toDateString();
            $checkOutStr = Carbon::parse((string) $primaryReservation->check_out_date)->toDateString();
            if ($primaryReservation->status === ReservationStatus::Pending) {
                $stayPhase = 'pending_approval';
            } elseif ($checkInStr <= $today && $checkOutStr > $today) {
                $stayPhase = 'in_residence';
            } elseif ($checkInStr === $today) {
                $stayPhase = 'arriving_today';
            } else {
                $stayPhase = 'upcoming_confirmed';
            }
        } elseif ($recentReservations->contains(fn (Reservation $r) => $r->status === ReservationStatus::Completed)) {
            $stayPhase = 'recent_completed';
        }

        return Inertia::render('dashboard', [
            'isCustomer' => true,
            'isAccountant' => false,
            'userRole' => $user->role->value,
            'showAdministrativeData' => false,
            'customerName' => $user->name,
            'primaryReservation' => $primaryReservation,
            'hasActiveOrUpcomingStay' => $primaryReservation !== null,
            'stayPhase' => $stayPhase,
            'isOverdueCheckout' => false,
            'recentReservations' => $recentReservations,
            'counts' => $counts,
        ]);
    }

    public function create(Request $request): Response
    {
        $dates = $this->validatedDates($request);
        $guests = $request->integer('guests', 1);
        $availableRooms = $this->availableRooms($dates['check_in_date'], $dates['check_out_date'], $guests);
        $user = $request->user();

        $nameParts = explode(' ', trim($user->name), 2);
        $selectedRoomId = $request->integer('room_id') ?: null;

        return Inertia::render('booking/create', [
            'availableRooms' => $availableRooms,
            'rooms' => $availableRooms,
            'selectedRoomId' => $selectedRoomId,
            'selectionError' => null,
            'dates' => $dates,
            'adults' => $request->integer('adults', $guests),
            'children' => $request->integer('children', 0),
            'filters' => [
                ...$dates,
                'guests' => $guests,
            ],
            'idTypes' => GuestIdType::cases(),
            'guestIdTypes' => GuestIdType::cases(),
            'paymentMethods' => PaymentMethod::cases(),
            'defaultGuest' => [
                'first_name' => $nameParts[0] ?? '',
                'last_name' => $nameParts[1] ?? '',
                'email' => $user->email,
            ],
            'maxProofKilobytes' => StoreCustomerBookingRequest::MAX_PROOF_KILOBYTES,
        ]);
    }

    public function store(StoreCustomerBookingRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $customer = $request->user();
        $proofPath = $request->hasFile('proof')
            ? $request->file('proof')->store('payment-proofs', 'local')
            : null;

        try {
            $reservation = DB::transaction(function () use ($validated, $customer, $proofPath): Reservation {
                $guest = Guest::create([
                    'first_name' => $validated['guest_first_name'],
                    'last_name' => $validated['guest_last_name'],
                    'email' => $validated['guest_email'] ?? $customer->email,
                    'phone' => $validated['guest_phone'] ?? null,
                    'address' => $validated['guest_address'] ?? null,
                    'city' => $validated['guest_city'] ?? null,
                    'country' => $validated['guest_country'] ?? null,
                    'id_type' => $validated['guest_id_type'] ?? null,
                    'id_number' => $validated['guest_id_number'] ?? null,
                    'date_of_birth' => $validated['guest_date_of_birth'] ?? null,
                    'notes' => $validated['guest_notes'] ?? null,
                    'is_active' => true,
                ]);

                /** @var Room $room */
                $room = Room::findOrFail($validated['room_id']);
                $nights = max(1, (int) Carbon::parse($validated['check_in_date'])->diffInDays(Carbon::parse($validated['check_out_date'])));
                $totalAmount = bcmul((string) $room->price_per_night, (string) $nights, 2);

                return $this->bookingService->book(
                    [
                        'room_id' => (int) $validated['room_id'],
                        'guest_id' => $guest->id,
                        'customer_id' => $customer->id,
                        'check_in_date' => $validated['check_in_date'],
                        'check_out_date' => $validated['check_out_date'],
                        'adults' => (int) $validated['adults'],
                        'children' => (int) ($validated['children'] ?? 0),
                        'special_requests' => $validated['special_requests'] ?? null,
                        'status' => ReservationStatus::Pending,
                    ],
                    $customer,
                    false,
                    [
                        'amount' => $totalAmount,
                        'payment_method' => $validated['payment_method'],
                        'reference_number' => $validated['reference_number'] ?? null,
                        'notes' => $validated['payment_notes'] ?? 'Customer booking payment submission.',
                        'proof_path' => $proofPath,
                        'requires_verification' => true,
                    ],
                );
            });
        } catch (\Throwable $e) {
            if ($proofPath) {
                Storage::disk('local')->delete($proofPath);
            }

            throw $e;
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Booking submitted! Your reservation is pending payment verification.'),
        ]);

        return to_route('customer.reservations.show', $reservation);
    }

    public function reservations(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::enum(ReservationStatus::class)],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $reservations = $request->user()
            ->reservations()
            ->with(['guest', 'room', 'payments.verification'])
            ->filterStatus($filters['status'] ?? null)
            ->search($filters['search'] ?? null)
            ->latest('id')
            ->paginate(10)
            ->withQueryString();

        $reservations->getCollection()->each->append(['total_paid', 'remaining_balance', 'payment_status']);

        return Inertia::render('booking/index', [
            'reservations' => $reservations,
            'filters' => $filters,
            'statuses' => collect(ReservationStatus::cases())->map(fn (ReservationStatus $s) => [
                'value' => $s->value,
                'label' => $s->label(),
            ])->all(),
        ]);
    }

    public function show(Request $request, Reservation $reservation): Response
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        $reservation->load(['guest', 'room', 'payments.verification']);
        $reservation->append(['total_paid', 'total_charges', 'remaining_balance', 'payment_status']);

        $minDaysBefore = max(0, SystemSetting::getInt('cancellation_window_days', 2));
        $canCancel = in_array($reservation->status, [ReservationStatus::Pending, ReservationStatus::Confirmed], true)
            && Carbon::today()->lte($reservation->check_in_date->copy()->subDays($minDaysBefore));

        return Inertia::render('booking/show', [
            'reservation' => $reservation,
            'paymentMethods' => PaymentMethod::cases(),
            'canCancel' => $canCancel,
            'cancellationWindowDays' => $minDaysBefore,
            'maxProofKilobytes' => StoreCustomerBookingRequest::MAX_PROOF_KILOBYTES,
        ]);
    }

    public function storePayment(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        if ($reservation->status === ReservationStatus::Cancelled) {
            throw ValidationException::withMessages([
                'amount' => 'Cancelled reservations cannot accept payments.',
            ]);
        }

        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'reference_number' => [
                Rule::requiredIf(fn () => in_array($request->input('payment_method'), [
                    PaymentMethod::BankTransfer->value,
                    PaymentMethod::GCash->value,
                    PaymentMethod::Card->value,
                ], true)),
                'nullable',
                'string',
                'max:100',
            ],
            'notes' => ['nullable', 'string', 'max:500'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.StoreCustomerBookingRequest::MAX_PROOF_KILOBYTES],
        ]);

        $proofPath = $request->hasFile('proof')
            ? $request->file('proof')->store('payment-proofs', 'local')
            : null;

        try {
            DB::transaction(function () use ($reservation, $validated, $request, $proofPath): void {
                $locked = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

                $totalPaid = (string) ($locked->payments()
                    ->where('status', PaymentStatus::Paid)
                    ->lockForUpdate()
                    ->sum('amount') ?? '0.00');
                $pendingAmount = (string) ($locked->payments()
                    ->where('status', PaymentStatus::Pending)
                    ->lockForUpdate()
                    ->sum('amount') ?? '0.00');

                $remaining = bcsub((string) $locked->total_amount, bcadd($totalPaid, $pendingAmount, 2), 2);
                $submitted = bcadd((string) $validated['amount'], '0.00', 2);

                if (bccomp($remaining, '0.00', 2) <= 0) {
                    throw ValidationException::withMessages([
                        'amount' => 'This reservation has no remaining balance awaiting payment.',
                    ]);
                }

                if (bccomp($submitted, $remaining, 2) > 0) {
                    throw ValidationException::withMessages([
                        'amount' => "Payment amount (₱{$submitted}) cannot exceed the remaining balance of ₱{$remaining}.",
                    ]);
                }

                $payment = Payment::createWithGeneratedNumber([
                    'reservation_id' => $locked->id,
                    'amount' => $submitted,
                    'payment_method' => $validated['payment_method'],
                    'payment_date' => Carbon::today()->toDateString(),
                    'status' => PaymentStatus::Pending,
                    'reference_number' => $validated['reference_number'] ?? null,
                    'notes' => $validated['notes'] ?? 'Customer payment submission.',
                    'recorded_by_user_id' => $request->user()->id,
                    'proof_path' => $proofPath,
                ]);

                PaymentVerification::create([
                    'payment_id' => $payment->id,
                    'reservation_id' => $locked->id,
                    'status' => 'pending',
                ]);
            });
        } catch (\Throwable $e) {
            if ($proofPath) {
                Storage::disk('local')->delete($proofPath);
            }

            throw $e;
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Payment submitted for staff verification.'),
        ]);

        return back();
    }

    public function cancel(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $this->bookingService->cancel(
            $reservation,
            $request->user(),
            $validated['reason'] ?? 'Cancelled by customer.',
            enforceCustomerWindow: true,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Your reservation has been cancelled.'),
        ]);

        return back();
    }

    public function receipt(Request $request, Payment $payment): Response
    {
        abort_unless($payment->reservation?->customer_id === $request->user()->id, 404);

        $payment->load(['reservation.guest', 'reservation.room', 'verification.verifiedBy']);

        $reservation = $payment->reservation;
        if ($reservation) {
            $reservation->append(['total_paid', 'total_charges', 'remaining_balance']);
        }

        $currentRemaining = $reservation ? (string) $reservation->remaining_balance : '0.00';
        $previousBalance = $payment->status === PaymentStatus::Paid
            ? bcadd($currentRemaining, (string) $payment->amount, 2)
            : $currentRemaining;

        return Inertia::render('payments/documents/receipt', [
            'payment' => $payment,
            'receiptNumber' => sprintf('REC-%06d', $payment->id),
            'previousBalance' => (float) $previousBalance,
            'remainingBalance' => (float) $currentRemaining,
            'recordedBy' => null,
            'printedAt' => Carbon::now()->toIso8601String(),
            'hotelInfo' => [
                'name' => SystemSetting::getValue('hotel_name', 'Grandview Hotel & Suites'),
                'tagline' => SystemSetting::getValue('about_short', 'Hospitality & Reservations'),
                'address' => SystemSetting::getValue('hotel_address', 'Not set'),
                'phone' => SystemSetting::getValue('contact_phone', 'Not set'),
                'email' => SystemSetting::getValue('contact_email', 'Not set'),
            ],
            'backUrl' => route('customer.reservations.show', $reservation),
            'isCustomer' => true,
        ]);
    }

    /**
     * @return array{check_in_date: string, check_out_date: string}
     */
    private function validatedDates(Request $request): array
    {
        $today = Carbon::today()->toDateString();

        $validated = $request->validate([
            'check_in_date' => ['nullable', 'date', 'after_or_equal:today'],
            'check_out_date' => ['nullable', 'date', 'after:check_in_date'],
        ]);

        $checkIn = $validated['check_in_date'] ?? $today;
        $checkOut = $validated['check_out_date'] ?? Carbon::parse($checkIn)->addDay()->toDateString();

        if (Carbon::parse($checkOut)->lte(Carbon::parse($checkIn))) {
            $checkOut = Carbon::parse($checkIn)->addDay()->toDateString();
        }

        return [
            'check_in_date' => $checkIn,
            'check_out_date' => $checkOut,
        ];
    }

    /**
     * @return Collection<int, Room>
     */
    private function availableRooms(string $checkIn, string $checkOut, ?int $guests = null)
    {
        return $this->roomAvailability->availableRooms($checkIn, $checkOut, $guests);
    }
}
