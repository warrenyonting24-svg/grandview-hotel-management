<?php

namespace App\Http\Controllers;

use App\GuestIdType;
use App\Http\Requests\StoreCustomerBookingRequest;
use App\Models\Guest;
use App\Models\Payment;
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
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CustomerBookingController extends Controller
{
    public function __construct(private RoomAvailabilityService $roomAvailability) {}

    public function create(Request $request): Response
    {
        $dates = $this->validatedDates($request);
        $selectedRoomId = $request->validate([
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
        ])['room_id'] ?? null;
        $selectedRoomId = $selectedRoomId === null ? null : (int) $selectedRoomId;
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

            if (! $room || ! $room->is_active || $room->status !== RoomStatus::Available) {
                throw ValidationException::withMessages([
                    'room_id' => 'The selected room is no longer available.',
                ]);
            }

            $checkIn = Carbon::parse($validated['check_in_date']);
            $checkOut = Carbon::parse($validated['check_out_date']);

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
                'status' => ReservationStatus::Confirmed,
                'special_requests' => $validated['special_requests'] ?? null,
            ]);

            Payment::createWithGeneratedNumber([
                'reservation_id' => $reservation->id,
                'amount' => $totalAmount,
                'payment_method' => $validated['payment_method'],
                'payment_date' => now()->toDateString(),
                'status' => PaymentStatus::Paid,
                'notes' => 'Customer booking payment record',
            ]);

            return $reservation;
        });

        return to_route('customer.reservations.show', $reservation);
    }

    public function reservations(Request $request): Response
    {
        $reservations = $request->user()->reservations()
            ->with(['guest', 'room', 'payments'])
            ->latest()
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('booking/index', [
            'reservations' => $reservations,
        ]);
    }

    public function show(Request $request, Reservation $reservation): Response
    {
        abort_unless($reservation->customer_id === $request->user()->id, 404);

        $reservation->load(['guest', 'room', 'payments']);
        $reservation->append(['total_paid', 'remaining_balance']);

        return Inertia::render('booking/show', [
            'reservation' => $reservation,
        ]);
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
