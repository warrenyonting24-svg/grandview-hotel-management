<?php

namespace App\Http\Controllers;

use App\FolioChargeStatus;
use App\GuestIdType;
use App\Http\Requests\StoreReservationRequest;
use App\Http\Requests\UpdateReservationRequest;
use App\Models\AuditLog;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomMove;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\GuestService;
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
            'today_departures' => Reservation::where('status', ReservationStatus::CheckedIn)
                ->whereDate('check_out_date', $today)
                ->count(),
            'confirmed_count' => Reservation::where('status', ReservationStatus::Confirmed)->count(),
            'checked_in_count' => Reservation::where('status', ReservationStatus::CheckedIn)->count(),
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

            if ($checkIn->isToday() && $room->status === RoomStatus::Occupied) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is currently occupied and unavailable for same-day arrival.',
                ]);
            }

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
            'room',
            'payments.verification.verifiedBy:id,name',
            'charges.creator',
            'noShowBy:id,name',
            'roomMoves.fromRoom:id,room_number,room_type,floor',
            'roomMoves.toRoom:id,room_number,room_type,floor',
            'roomMoves.user:id,name',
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
        if ($canManage && $reservation->status === ReservationStatus::CheckedIn) {
            $today = Carbon::today()->toDateString();
            $checkOut = Carbon::parse($reservation->check_out_date)->toDateString();
            $availableRoomsForMove = $this->roomAvailability->availableRooms($today, $checkOut)
                ->filter(fn (Room $r) => $r->id !== $reservation->room_id && $r->status !== RoomStatus::Occupied)
                ->values();
        }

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
                ReservationStatus::CheckedIn,
                ReservationStatus::CheckedOut,
            ], true)) {
                throw ValidationException::withMessages([
                    'reservation' => 'Checked-in and checked-out reservations cannot be edited.',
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

            if ($checkIn->isToday() && $room->status === RoomStatus::Occupied && $room->id !== $lockedReservation->room_id) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is currently occupied and unavailable for same-day arrival.',
                ]);
            }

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

        DB::transaction(function () use ($reservation, $request): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! in_array($lockedReservation->status, [
                ReservationStatus::Pending,
                ReservationStatus::Confirmed,
            ], true)) {
                throw ValidationException::withMessages([
                    'status' => match ($lockedReservation->status) {
                        ReservationStatus::Cancelled => 'This reservation is already cancelled.',
                        default => 'Only pending or confirmed reservations can be cancelled.',
                    },
                ]);
            }

            $oldStatus = $lockedReservation->status->value;
            $lockedReservation->update(['status' => ReservationStatus::Cancelled]);

            AuditLog::record([
                'user_id' => $request->user()->id,
                'action' => 'reservation.cancelled',
                'auditable' => $lockedReservation,
                'description' => "Reservation {$lockedReservation->reservation_number} was cancelled",
                'old_values' => ['status' => $oldStatus],
                'new_values' => ['status' => 'cancelled'],
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Reservation cancelled.')]);

        return back();
    }

    public function approve(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('reservations.confirm'), 403);

        DB::transaction(function () use ($reservation, $request): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReservation->status !== ReservationStatus::Pending) {
                throw ValidationException::withMessages([
                    'status' => match ($lockedReservation->status) {
                        ReservationStatus::Confirmed => 'This reservation is already confirmed.',
                        ReservationStatus::Cancelled => 'Cancelled reservations cannot be approved.',
                        default => 'Only pending reservations can be approved.',
                    },
                ]);
            }

            $room = Room::query()
                ->whereKey($lockedReservation->room_id)
                ->lockForUpdate()
                ->first();

            if (! $room || ! $room->is_active || $room->status === RoomStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'room_id' => 'The assigned room is inactive or under maintenance.',
                ]);
            }

            $checkIn = Carbon::parse($lockedReservation->check_in_date)->toDateString();
            $checkOut = Carbon::parse($lockedReservation->check_out_date)->toDateString();

            if (Reservation::overlapping(
                $room->id,
                $checkIn,
                $checkOut,
                $lockedReservation->id,
            )->lockForUpdate()->exists()) {
                throw ValidationException::withMessages([
                    'room_id' => 'The room is no longer available for the requested dates due to a conflicting reservation.',
                ]);
            }

            $lockedReservation->update(['status' => ReservationStatus::Confirmed]);

            AuditLog::record([
                'user_id' => $request->user()->id,
                'action' => 'reservation.approved',
                'auditable' => $lockedReservation,
                'description' => "Reservation {$lockedReservation->reservation_number} approved and confirmed",
                'old_values' => ['status' => 'pending'],
                'new_values' => ['status' => 'confirmed'],
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Reservation approved and confirmed.')]);

        return back();
    }

    public function noShow(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('no_show.perform'), 403);

        DB::transaction(function () use ($reservation, $request): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReservation->status === ReservationStatus::CheckedIn) {
                throw ValidationException::withMessages([
                    'no_show' => 'Cannot mark an already checked-in reservation as no-show.',
                ]);
            }

            if ($lockedReservation->status === ReservationStatus::CheckedOut) {
                throw ValidationException::withMessages([
                    'no_show' => 'Cannot mark an already checked-out reservation as no-show.',
                ]);
            }

            if ($lockedReservation->status === ReservationStatus::NoShow) {
                throw ValidationException::withMessages([
                    'no_show' => 'This reservation is already marked as no-show.',
                ]);
            }

            if ($lockedReservation->status === ReservationStatus::Cancelled) {
                throw ValidationException::withMessages([
                    'no_show' => 'Cannot mark a cancelled reservation as no-show.',
                ]);
            }

            if (! in_array($lockedReservation->status, [
                ReservationStatus::Pending,
                ReservationStatus::Confirmed,
            ], true)) {
                throw ValidationException::withMessages([
                    'no_show' => 'Only pending or confirmed reservations can be marked as no-show.',
                ]);
            }

            $lockedReservation->update([
                'status' => ReservationStatus::NoShow,
                'no_show_at' => Carbon::now(),
                'no_show_by_user_id' => $request->user()->id,
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Reservation marked as No-Show.')]);

        return to_route('reservations.show', $reservation);
    }

    public function moveRoom(Request $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('room_move.perform'), 403);

        $validated = $request->validate([
            'to_room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'reason' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $newRoomId = (int) ($validated['to_room_id'] ?? $validated['room_id'] ?? 0);
        if ($newRoomId <= 0) {
            throw ValidationException::withMessages([
                'to_room_id' => 'The destination room is required.',
            ]);
        }

        DB::transaction(function () use ($reservation, $validated, $newRoomId, $request): void {
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReservation->status !== ReservationStatus::CheckedIn) {
                throw ValidationException::withMessages([
                    'room_move' => 'Only in-house (checked-in) guests can be moved to another room.',
                ]);
            }

            $oldRoomId = (int) $lockedReservation->room_id;

            if ($oldRoomId === $newRoomId) {
                throw ValidationException::withMessages([
                    'to_room_id' => 'The destination room cannot be the same as the current room.',
                ]);
            }

            // Lock rooms in ascending ID order to prevent deadlocks
            $firstRoomId = min($oldRoomId, $newRoomId);
            $secondRoomId = max($oldRoomId, $newRoomId);

            $firstRoom = Room::query()->whereKey($firstRoomId)->lockForUpdate()->first();
            $secondRoom = Room::query()->whereKey($secondRoomId)->lockForUpdate()->first();

            $oldRoom = $oldRoomId === $firstRoomId ? $firstRoom : $secondRoom;
            $destinationRoom = $newRoomId === $firstRoomId ? $firstRoom : $secondRoom;

            if (! $destinationRoom || ! $destinationRoom->is_active) {
                throw ValidationException::withMessages([
                    'to_room_id' => 'The destination room is inactive and cannot be assigned.',
                ]);
            }

            if ($destinationRoom->status === RoomStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'to_room_id' => 'The destination room is currently under maintenance.',
                ]);
            }

            if ($destinationRoom->status === RoomStatus::Occupied) {
                throw ValidationException::withMessages([
                    'to_room_id' => 'The destination room is currently occupied.',
                ]);
            }

            // Also ensure destination room is not in Cleaning state if only Available is allowed
            if ($destinationRoom->status === RoomStatus::Cleaning) {
                throw ValidationException::withMessages([
                    'to_room_id' => 'The destination room is currently being cleaned and is not ready.',
                ]);
            }

            // Check overlapping reservations for destination room from today until check_out_date
            $today = Carbon::today()->toDateString();
            $checkOutDate = Carbon::parse($lockedReservation->check_out_date)->toDateString();

            $hasConflict = Reservation::query()
                ->where('room_id', $destinationRoom->id)
                ->where('id', '!=', $lockedReservation->id)
                ->whereIn('status', [
                    ReservationStatus::Pending,
                    ReservationStatus::Confirmed,
                    ReservationStatus::CheckedIn,
                ])
                ->whereDate('check_in_date', '<', $checkOutDate)
                ->whereDate('check_out_date', '>', $today)
                ->lockForUpdate()
                ->exists();

            if ($hasConflict) {
                throw ValidationException::withMessages([
                    'to_room_id' => 'The destination room is not available due to an overlapping reservation.',
                ]);
            }

            // Create RoomMove audit record
            RoomMove::create([
                'reservation_id' => $lockedReservation->id,
                'from_room_id' => $oldRoom->id,
                'to_room_id' => $destinationRoom->id,
                'user_id' => $request->user()->id,
                'moved_at' => Carbon::now(),
                'reason' => $validated['reason'],
                'notes' => $validated['notes'] ?? null,
            ]);

            // Update reservation room_id
            $lockedReservation->update([
                'room_id' => $destinationRoom->id,
            ]);

            // Update Old Room status: if Occupied, becomes Cleaning. If Maintenance, stays Maintenance.
            if ($oldRoom && $oldRoom->status === RoomStatus::Occupied) {
                $oldRoom->update(['status' => RoomStatus::Cleaning]);
            }

            // Update Destination Room status: becomes Occupied
            $destinationRoom->update(['status' => RoomStatus::Occupied]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest moved to new room successfully.')]);

        return to_route('reservations.show', $reservation);
    }

    public function registrationCard(Request $request, Reservation $reservation): Response
    {
        $reservation->load([
            'guest',
            'room',
        ]);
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
            'backUrl' => route('reservations.show', $reservation),
        ]);
    }

    public function folio(Request $request, Reservation $reservation): Response
    {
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
            'backUrl' => route('reservations.show', $reservation),
        ]);
    }
}
