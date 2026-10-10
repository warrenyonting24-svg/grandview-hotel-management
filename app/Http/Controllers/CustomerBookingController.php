<?php

namespace App\Http\Controllers;

use App\FolioChargeStatus;
use App\GuestIdType;
use App\Http\Requests\StoreCustomerBookingRequest;
use App\Models\AuditLog;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\RoomAvailabilityService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CustomerBookingController extends Controller
{
    public function __construct(private RoomAvailabilityService $roomAvailability) {}

    public function create(Request $request): Response
    {
        $dates = $this->validatedDates($request);
        $validated = $request->validate([
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'adults' => ['nullable', 'integer', 'min:1'],
            'children' => ['nullable', 'integer', 'min:0'],
        ]);
        $selectedRoomId = isset($validated['room_id']) ? (int) $validated['room_id'] : null;
        $adults = isset($validated['adults']) ? (int) $validated['adults'] : 1;
        $children = isset($validated['children']) ? (int) $validated['children'] : 0;
        $rooms = $this->availableRooms($dates['check_in_date'], $dates['check_out_date']);
        $selectionError = null;

        if ($selectedRoomId !== null && ! collect($rooms)->contains('id', $selectedRoomId)) {
            $selectionError = 'The selected room is no longer available for the selected dates.';
            $selectedRoomId = null;
        }

        return Inertia::render('booking/create', [
            'rooms' => $rooms,
            'paymentMethods' => PaymentMethod::cases(),
            'guestIdTypes' => GuestIdType::cases(),
            'dates' => $dates,
            'adults' => $adults,
            'children' => $children,
            'selectedRoomId' => $selectedRoomId,
            'selectionError' => $selectionError,
        ]);
    }

    public function store(StoreCustomerBookingRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $customer = $request->user();

        $reservation = DB::transaction(function () use ($validated, $customer): Reservation {
            $room = Room::query()->whereKey($validated['room_id'])->lockForUpdate()->first();

            if (! $room || ! $room->is_active || $room->status === RoomStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is no longer available.',
                ]);
            }

            $checkIn = Carbon::parse($validated['check_in_date']);
            $checkOut = Carbon::parse($validated['check_out_date']);

            if ($checkIn->isToday() && $room->status === RoomStatus::Occupied) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is currently occupied and unavailable for same-day booking.',
                ]);
            }

            if (Reservation::overlapping(
                $room->id,
                $checkIn->toDateString(),
                $checkOut->toDateString(),
            )->lockForUpdate()->exists()) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is no longer available for these dates.',
                ]);
            }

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

            $nights = $checkIn->diffInDays($checkOut);
            $pricePerNight = (float) $room->price_per_night;
            $totalAmount = round($pricePerNight * $nights, 2);

            $reservation = Reservation::createWithGeneratedNumber([
                'customer_id' => $customer->id,
                'guest_id' => $guest->id,
                'room_id' => $room->id,
                'check_in_date' => $checkIn->toDateString(),
                'check_out_date' => $checkOut->toDateString(),
                'adults' => $validated['adults'],
                'children' => $validated['children'] ?? 0,
                'price_per_night' => $pricePerNight,
                'number_of_nights' => $nights,
                'total_amount' => $totalAmount,
                'status' => ReservationStatus::Pending,
                'special_requests' => $validated['special_requests'] ?? null,
            ]);

            $payment = Payment::createWithGeneratedNumber([
                'reservation_id' => $reservation->id,
                'amount' => $totalAmount,
                'payment_method' => $validated['payment_method'],
                'payment_date' => now()->toDateString(),
                'status' => PaymentStatus::Pending,
                'reference_number' => $validated['reference_number'] ?? null,
                'notes' => $validated['payment_notes'] ?? 'Customer booking payment pending verification',
                'recorded_by_user_id' => auth()->id(),
            ]);

            PaymentVerification::create([
                'payment_id' => $payment->id,
                'reservation_id' => $reservation->id,
                'status' => 'pending',
                'notes' => 'Customer online booking submission awaiting review',
            ]);

            AuditLog::record([
                'user_id' => $customer->id,
                'action' => 'booking.created',
                'auditable' => $reservation,
                'description' => "Booking {$reservation->reservation_number} created by customer {$customer->name}",
                'new_values' => [
                    'reservation_number' => $reservation->reservation_number,
                    'total_amount' => $totalAmount,
                    'check_in_date' => $reservation->check_in_date,
                    'check_out_date' => $reservation->check_out_date,
                    'room_id' => $reservation->room_id,
                ],
            ]);

            AuditLog::record([
                'user_id' => $customer->id,
                'action' => 'payment.submitted',
                'auditable' => $payment,
                'description' => "Payment {$payment->payment_number} submitted via {$validated['payment_method']}",
                'new_values' => [
                    'payment_number' => $payment->payment_number,
                    'amount' => $totalAmount,
                    'payment_method' => $validated['payment_method'],
                    'reference_number' => $validated['reference_number'] ?? null,
                    'status' => 'pending',
                ],
            ]);

            return $reservation;
        });

        Inertia::flash('toast', [
            'type' => 'info',
            'message' => __('Your reservation request has been received and is awaiting approval and payment verification from Grandview Hotel & Suites.'),
        ]);

        session()->flash('just_booked', true);

        return to_route('customer.reservations.show', $reservation);
    }

    public function reservations(Request $request): Response
    {
        $reservations = $request->user()->reservations()
            ->with(['guest', 'room', 'payments.verification'])
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $reservations->through(function (Reservation $reservation) {
            $reservation->append([
                'total_paid',
                'remaining_balance',
                'payment_status',
            ]);

            return $reservation;
        });

        return Inertia::render('booking/index', [
            'reservations' => $reservations,
        ]);
    }

    public function show(Request $request, Reservation $reservation): Response
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        $reservation->load(['guest', 'room', 'payments.verification.verifiedBy:id,name', 'charges.creator']);

        foreach ($reservation->payments as $payment) {
            if ($payment->status === PaymentStatus::Pending && ! $payment->verification) {
                $verification = PaymentVerification::create([
                    'payment_id' => $payment->id,
                    'reservation_id' => $reservation->id,
                    'status' => 'pending',
                    'notes' => 'Customer online payment awaiting verification',
                ]);
                $payment->setRelation('verification', $verification);
            }
        }

        $reservation->append([
            'total_paid',
            'total_charges',
            'room_charges',
            'additional_charges',
            'remaining_balance',
            'payment_status',
        ]);

        return Inertia::render('booking/show', [
            'reservation' => $reservation,
            'justBooked' => (bool) $request->session()->get('just_booked', false) || $request->boolean('just_booked'),
        ]);
    }

    public function registrationCard(Request $request, Reservation $reservation): Response
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        $reservation->load(['guest', 'room']);
        $reservation->append([
            'total_charges',
            'room_charges',
            'remaining_balance',
        ]);

        return Inertia::render('reservations/documents/registration-card', [
            'reservation' => $reservation,
            'documentNumber' => sprintf('REG-%05d', $reservation->id),
            'printedAt' => Carbon::now()->toIso8601String(),
            'hotelInfo' => [
                'name' => 'Grandview Hotel & Suites',
                'tagline' => 'Luxury Hospitality & Suites',
                'address' => '100 Grand Boulevard, Bonifacio Global City, Metro Manila, Philippines 1634',
                'phone' => '+63 (2) 8123-4567',
                'email' => 'reservations@grandviewhotel.com',
                'website' => 'www.grandviewhotel.com',
                'tin' => 'TIN 004-892-110-000 VAT Reg.',
            ],
            'backUrl' => route('customer.reservations.show', $reservation),
        ]);
    }

    public function folio(Request $request, Reservation $reservation): Response
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        $reservation->load([
            'guest',
            'room',
            'charges' => fn ($q) => $q->where('status', FolioChargeStatus::Active)->orderBy('charge_date')->with('creator:id,name'),
            'payments' => fn ($q) => $q->where('status', PaymentStatus::Paid)->orderBy('payment_date')->orderBy('id'),
        ]);
        $reservation->append([
            'total_paid',
            'total_charges',
            'room_charges',
            'additional_charges',
            'remaining_balance',
        ]);

        return Inertia::render('reservations/documents/folio', [
            'reservation' => $reservation,
            'invoiceNumber' => sprintf('INV-%05d', $reservation->id),
            'folioNumber' => sprintf('FOL-%05d', $reservation->id),
            'documentDate' => Carbon::today()->toDateString(),
            'printedAt' => Carbon::now()->toIso8601String(),
            'hotelInfo' => [
                'name' => 'Grandview Hotel & Suites',
                'tagline' => 'Luxury Hospitality & Suites',
                'address' => '100 Grand Boulevard, Bonifacio Global City, Metro Manila, Philippines 1634',
                'phone' => '+63 (2) 8123-4567',
                'email' => 'billing@grandviewhotel.com',
                'website' => 'www.grandviewhotel.com',
                'tin' => 'TIN 004-892-110-000 VAT Reg.',
            ],
            'backUrl' => route('customer.reservations.show', $reservation),
        ]);
    }

    public function receipt(Request $request, Payment $payment): Response
    {
        $payment->load(['reservation.guest', 'reservation.room']);

        abort_unless($payment->reservation?->customer_id === $request->user()->id, 404);

        $reservation = $payment->reservation;
        if ($reservation) {
            $reservation->append([
                'total_paid',
                'total_charges',
                'remaining_balance',
            ]);
        }

        $currentRemaining = $reservation ? (string) $reservation->remaining_balance : '0.00';
        $paymentAmount = (string) $payment->amount;
        $previousBalance = bcadd($currentRemaining, $paymentAmount, 2);

        return Inertia::render('payments/documents/receipt', [
            'payment' => $payment,
            'receiptNumber' => sprintf('REC-%06d', $payment->id),
            'previousBalance' => (float) $previousBalance,
            'remainingBalance' => (float) $currentRemaining,
            'recordedBy' => 'Front Desk Cashier',
            'printedAt' => Carbon::now()->toIso8601String(),
            'hotelInfo' => [
                'name' => 'Grandview Hotel & Suites',
                'tagline' => 'Luxury Hospitality & Suites',
                'address' => '100 Grand Boulevard, Bonifacio Global City, Metro Manila, Philippines 1634',
                'phone' => '+63 (2) 8123-4567',
                'email' => 'finance@grandviewhotel.com',
                'website' => 'www.grandviewhotel.com',
                'tin' => 'TIN 004-892-110-000 VAT Reg.',
            ],
            'backUrl' => route('customer.reservations.show', $payment->reservation),
        ]);
    }

    public function storePayment(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        if ($reservation->status === ReservationStatus::Cancelled) {
            throw ValidationException::withMessages([
                'payment' => 'Cannot submit payments for cancelled reservations.',
            ]);
        }

        $reservation->append(['remaining_balance']);
        $remaining = (float) $reservation->remaining_balance;
        if ($remaining <= 0) {
            throw ValidationException::withMessages([
                'amount' => 'This reservation folio is already fully settled.',
            ]);
        }

        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:1', 'max:'.$remaining],
            'payment_method' => ['required', Rule::in([
                PaymentMethod::GCash->value,
                PaymentMethod::BankTransfer->value,
                PaymentMethod::Card->value,
                PaymentMethod::Cash->value,
            ])],
            'reference_number' => [
                'nullable',
                'string',
                'max:100',
                Rule::requiredIf(fn () => in_array($request->payment_method, [
                    PaymentMethod::GCash->value,
                    PaymentMethod::BankTransfer->value,
                ])),
            ],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $hasPending = $reservation->payments()
            ->where('status', PaymentStatus::Pending)
            ->exists();

        if ($hasPending) {
            throw ValidationException::withMessages([
                'amount' => 'You already have a payment submission pending verification for this reservation. Please wait for finance review or settle at the front desk.',
            ]);
        }

        if (! empty($validated['reference_number'])) {
            $duplicate = Payment::query()
                ->where('reference_number', $validated['reference_number'])
                ->where('status', '!=', PaymentStatus::Rejected)
                ->exists();

            if ($duplicate) {
                throw ValidationException::withMessages([
                    'reference_number' => 'This transaction / reference number has already been submitted for another payment.',
                ]);
            }
        }

        $customer = $request->user();

        DB::transaction(function () use ($validated, $customer, $reservation): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->id)
                ->lockForUpdate()
                ->firstOrFail();

            $payment = Payment::createWithGeneratedNumber([
                'reservation_id' => $lockedReservation->id,
                'amount' => round((float) $validated['amount'], 2),
                'payment_method' => $validated['payment_method'],
                'payment_date' => now()->toDateString(),
                'status' => PaymentStatus::Pending,
                'reference_number' => $validated['reference_number'] ?? null,
                'notes' => $validated['notes'] ?? 'Customer online payment submission awaiting verification',
                'recorded_by_user_id' => auth()->id(),
            ]);

            PaymentVerification::create([
                'payment_id' => $payment->id,
                'reservation_id' => $lockedReservation->id,
                'status' => 'pending',
                'notes' => 'Customer online payment submission for '.$lockedReservation->reservation_number,
            ]);

            AuditLog::record([
                'user_id' => $customer->id,
                'action' => 'payment.submitted',
                'auditable' => $payment,
                'description' => "Customer {$customer->name} submitted payment {$payment->payment_number} via {$validated['payment_method']}",
                'new_values' => [
                    'payment_number' => $payment->payment_number,
                    'amount' => $payment->amount,
                    'payment_method' => $validated['payment_method'],
                    'reference_number' => $validated['reference_number'] ?? null,
                    'status' => 'pending',
                ],
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Your payment details have been submitted and are awaiting verification by Grandview Hotel & Suites.'),
        ]);

        return to_route('customer.reservations.show', $reservation);
    }

    /**
     * @return array{check_in_date: string, check_out_date: string}
     */
    private function validatedDates(Request $request): array
    {
        $dates = $request->validate([
            'check_in_date' => ['nullable', 'date', 'after_or_equal:today'],
            'check_out_date' => ['nullable', 'date', 'after:check_in_date'],
        ]);

        $checkIn = $dates['check_in_date'] ?? now()->toDateString();

        return [
            'check_in_date' => $checkIn,
            'check_out_date' => $dates['check_out_date'] ?? now()->addDay()->toDateString(),
        ];
    }

    /**
     * @return array<int, Room>
     */
    private function availableRooms(string $checkIn, string $checkOut): array
    {
        return $this->roomAvailability->availableRooms($checkIn, $checkOut)
            ->all();
    }
}
