<?php

namespace App\Http\Controllers;

use App\GuestIdType;
use App\Http\Requests\StoreReservationRequest;
use App\Http\Requests\UpdateReservationRequest;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\GuestService;
use App\Services\ReservationBookingService;
use App\Services\RoomAvailabilityService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ReservationController extends Controller
{
    public function __construct(
        private readonly RoomAvailabilityService $roomAvailability,
        private readonly GuestService $guestService,
    ) {}

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string', 'max:50'],
            'check_in_date' => ['nullable', 'date'],
        ]);

        $reservations = Reservation::query()
            ->with(['guest', 'room', 'payments.verification'])
            ->search($filters['search'] ?? null)
            ->filterStatus($filters['status'] ?? null)
            ->filterCheckIn($filters['check_in_date'] ?? null)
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

        $canManage = $request->user()?->can('reservations.update') ?? false;

        $today = Carbon::today()->toDateString();

        $summary = [
            'today_arrivals' => Reservation::where('status', ReservationStatus::Confirmed)
                ->whereDate('check_in_date', $today)
                ->count(),
            'today_departures' => Reservation::where('status', ReservationStatus::Confirmed)
                ->whereDate('check_out_date', $today)
                ->count(),
            'confirmed_count' => Reservation::where('status', ReservationStatus::Confirmed)->count(),
            'completed_count' => Reservation::where('status', ReservationStatus::Completed)->count(),
            'pending_count' => Reservation::where('status', ReservationStatus::Pending)->count(),
        ];

        return Inertia::render('reservations/index', [
            'reservations' => $reservations,
            'filters' => $filters,
            'statuses' => ReservationStatus::cases(),
            'canManage' => $canManage,
            'summary' => $summary,
        ]);
    }

    public function create(): Response
    {
        $guests = Guest::where('is_active', true)
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->get(['id', 'first_name', 'last_name', 'email', 'phone']);

        $rooms = Room::where('is_active', true)
            ->where('status', '!=', RoomStatus::Maintenance)
            ->orderBy('room_number')
            ->get(['id', 'room_number', 'room_type', 'floor', 'capacity', 'price_per_night', 'status', 'image_path']);

        return Inertia::render('reservations/create', [
            'guests' => $guests,
            'rooms' => $rooms,
            'paymentMethods' => PaymentMethod::cases(),
            'guestIdTypes' => GuestIdType::cases(),
        ]);
    }

    public function store(StoreReservationRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        if ($validated['guest_mode'] === 'new' && empty($validated['confirm_duplicate'])) {
            $potentialDuplicates = $this->guestService->findPotentialDuplicatesForInput([
                'first_name' => $validated['guest_first_name'],
                'last_name' => $validated['guest_last_name'],
                'email' => $validated['guest_email'] ?? null,
                'phone' => $validated['guest_phone'] ?? null,
                'id_type' => $validated['guest_id_type'] ?? null,
                'id_number' => $validated['guest_id_number'] ?? null,
            ]);

            if ($potentialDuplicates->isNotEmpty()) {
                return back()
                    ->with('potential_duplicates', $potentialDuplicates->values()->all())
                    ->with('warning', 'Potential duplicate guest profile(s) found. Please select an existing guest or confirm new guest creation.')
                    ->withErrors([
                        'guest_mode' => 'Potential duplicate guest profile detected. Review existing guests or confirm new creation.',
                    ])
                    ->withInput();
            }
        }

        $reservation = DB::transaction(function () use ($validated): Reservation {
            $room = Room::query()->whereKey($validated['room_id'])->lockForUpdate()->first();

            if (! $room || ! $room->is_active || $room->status === RoomStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is inactive or under maintenance. Please select another room.',
                ]);
            }

            $checkIn = Carbon::parse($validated['check_in_date']);
            $checkOut = Carbon::parse($validated['check_out_date']);

            if (Reservation::overlapping(
                $room->id,
                $checkIn->toDateString(),
                $checkOut->toDateString()
            )->lockForUpdate()->exists()) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is no longer available for these dates.',
                ]);
            }

            $guest = $validated['guest_mode'] === 'new'
                ? Guest::create([
                    'first_name' => $validated['guest_first_name'],
                    'last_name' => $validated['guest_last_name'],
                    'email' => $validated['guest_email'] ?? null,
                    'phone' => $validated['guest_phone'] ?? null,
                    'address' => $validated['guest_address'] ?? null,
                    'city' => $validated['guest_city'] ?? null,
                    'country' => $validated['guest_country'] ?? null,
                    'id_type' => $validated['guest_id_type'] ?? null,
                    'id_number' => $validated['guest_id_number'] ?? null,
                    'date_of_birth' => $validated['guest_date_of_birth'] ?? null,
                    'notes' => $validated['guest_notes'] ?? null,
                    'is_active' => true,
                ])
                : Guest::whereKey($validated['guest_id'])->where('is_active', true)->first();

            if (! $guest) {
                throw ValidationException::withMessages([
                    'guest_id' => 'The selected guest is inactive or no longer exists.',
                ]);
            }

            $nights = (int) $checkIn->diffInDays($checkOut);
            $pricePerNight = (float) $room->price_per_night;
            $totalAmount = round($pricePerNight * $nights, 2);
            $amountPaid = round((float) $validated['amount_paid'], 2);

            $reservation = Reservation::createWithGeneratedNumber([
                'guest_id' => $guest->id,
                'room_id' => $room->id,
                'check_in_date' => $validated['check_in_date'],
                'check_out_date' => $validated['check_out_date'],
                'adults' => $validated['adults'],
                'children' => $validated['children'] ?? 0,
                'price_per_night' => $pricePerNight,
                'number_of_nights' => $nights,
                'total_amount' => $totalAmount,
                'status' => ReservationStatus::Confirmed,
                'special_requests' => $validated['special_requests'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);

            if ($amountPaid > 0) {
                Payment::createWithGeneratedNumber([
                    'reservation_id' => $reservation->id,
                    'amount' => $amountPaid,
                    'payment_method' => $validated['payment_method'],
                    'payment_date' => $validated['payment_date'],
                    'status' => PaymentStatus::Paid,
                    'reference_number' => $validated['reference_number'] ?? null,
                    'notes' => $validated['payment_notes'] ?? null,
                    'recorded_by_user_id' => auth()->id(),
                ]);
            }

            return $reservation;
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Reservation created and confirmed.')]);

        return to_route('reservations.index');
    }

    public function show(Request $request, Reservation $reservation): Response
    {
        $reservation->load([
            'guest',
            'room.roomType',
            'payments.verification.verifiedBy:id,name',
        ]);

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

        $canManage = $request->user()?->can('reservations.update') ?? false;

        $availableRoomsForMove = [];

        return Inertia::render('reservations/show', [
            'reservation' => $reservation,
            'canManage' => $canManage,
            'availableRoomsForMove' => $availableRoomsForMove,
        ]);
    }

    public function edit(Reservation $reservation): Response
    {
        if ($reservation->status === ReservationStatus::Cancelled) {
            abort(403, 'Cancelled reservations cannot be edited.');
        }

        $reservation->load(['guest', 'room']);

        $guests = Guest::where('is_active', true)
            ->orWhere('id', $reservation->guest_id)
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->get(['id', 'first_name', 'last_name', 'email', 'phone']);

        $rooms = Room::where('is_active', true)
            ->orWhere('id', $reservation->room_id)
            ->orderBy('room_number')
            ->get(['id', 'room_number', 'room_type', 'capacity', 'price_per_night', 'image_path']);

        return Inertia::render('reservations/edit', [
            'reservation' => $reservation,
            'guests' => $guests,
            'rooms' => $rooms,
            'statuses' => ReservationStatus::cases(),
        ]);
    }

    public function update(UpdateReservationRequest $request, Reservation $reservation): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($validated, $reservation): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (in_array($lockedReservation->status, [
                ReservationStatus::Cancelled,
                ReservationStatus::Completed,
            ], true)) {
                throw ValidationException::withMessages([
                    'reservation' => 'Completed and cancelled reservations cannot be edited.',
                ]);
            }

            $room = Room::query()->whereKey($validated['room_id'])->lockForUpdate()->first();

            if (! $room || ! $room->is_active || $room->status === RoomStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is inactive or under maintenance.',
                ]);
            }

            $checkIn = Carbon::parse($validated['check_in_date']);
            $checkOut = Carbon::parse($validated['check_out_date']);

            if (Reservation::overlapping(
                $room->id,
                $checkIn->toDateString(),
                $checkOut->toDateString(),
                $lockedReservation->id,
            )->lockForUpdate()->exists()) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is no longer available for these dates.',
                ]);
            }

            $nights = (int) $checkIn->diffInDays($checkOut);
            $pricePerNight = (float) $room->price_per_night;

            $lockedReservation->update([
                ...$validated,
                'price_per_night' => $pricePerNight,
                'number_of_nights' => $nights,
                'total_amount' => round($pricePerNight * $nights, 2),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Reservation updated.')]);

        return to_route('reservations.index');
    }

    public function cancel(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('reservations.cancel'), 403);

        app(ReservationBookingService::class)->cancel(
            $reservation,
            $request->user(),
            $request->input('reason'),
            enforceCustomerWindow: false,
        );

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Reservation cancelled.')]);

        return back();
    }

    public function approve(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('reservations.confirm'), 403);

        app(ReservationBookingService::class)->confirm(
            $reservation,
            $request->user(),
        );

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Reservation approved and confirmed.')]);

        return back();
    }
}
