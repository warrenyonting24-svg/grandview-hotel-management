<?php

namespace App\Http\Controllers;

use App\Models\Reservation;
use App\Models\Room;
use App\ReservationStatus;
use App\RoomStatus;
use App\Services\RoomAvailabilityService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class FrontDeskController extends Controller
{
    public function __construct(
        protected RoomAvailabilityService $roomAvailability
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless(
            $user?->can('checkin.perform') || $user?->can('checkout.perform') || $user?->can('room_move.perform') || $user?->hasRole('front_desk') || $user?->hasRole('manager'),
            403
        );

        $canOverride = $user?->isSuperAdmin() || $user?->hasRole('manager');
        $today = Carbon::today()->toDateString();

        $search = $request->input('search');
        $floorFilter = $request->input('floor');
        $roomTypeFilter = $request->input('room_type');
        $roomStatusFilter = $request->input('room_status');
        $activeTab = $request->input('tab', 'rack');

        $allFloors = Room::query()->where('is_active', true)->distinct()->orderBy('floor')->pluck('floor');
        $allRoomTypes = Room::query()->where('is_active', true)->distinct()->orderBy('room_type')->pluck('room_type');

        // Clean available rooms for room move modal
        $availableRoomsForMove = Room::query()
            ->where('is_active', true)
            ->where('status', RoomStatus::Available)
            ->orderBy('room_number')
            ->get(['id', 'room_number', 'room_type', 'floor', 'price_per_night']);

        // 1. Operational Counts
        $arrivalsTodayQuery = Reservation::query()
            ->whereDate('check_in_date', $today)
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Pending, ReservationStatus::CheckedIn]);
        $arrivalsCount = (clone $arrivalsTodayQuery)->count();
        $arrivalsPendingCount = (clone $arrivalsTodayQuery)->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Pending])->count();
        $arrivalsCheckedInCount = (clone $arrivalsTodayQuery)->where('status', ReservationStatus::CheckedIn)->count();

        $departuresTodayQuery = Reservation::query()
            ->whereDate('check_out_date', $today)
            ->whereIn('status', [ReservationStatus::CheckedIn, ReservationStatus::CheckedOut]);
        $departuresCount = (clone $departuresTodayQuery)->count();
        $departuresPendingCount = (clone $departuresTodayQuery)->where('status', ReservationStatus::CheckedIn)->count();
        $departuresCheckedOutCount = (clone $departuresTodayQuery)->where('status', ReservationStatus::CheckedOut)->count();

        $inHouseQuery = Reservation::query()->where('status', ReservationStatus::CheckedIn);
        $inHouseCount = (clone $inHouseQuery)->count();

        $roomsQuery = Room::query()->where('is_active', true);
        $totalRooms = (clone $roomsQuery)->count();
        $availableRoomsCount = (clone $roomsQuery)->where('status', RoomStatus::Available)->count();
        $occupiedRoomsCount = (clone $roomsQuery)->where('status', RoomStatus::Occupied)->count();
        $cleaningRoomsCount = (clone $roomsQuery)->where('status', RoomStatus::Cleaning)->count();
        $maintenanceRoomsCount = (clone $roomsQuery)->where('status', RoomStatus::Maintenance)->count();

        // 2. Fetch Rooms for Room Rack
        $rooms = Room::query()
            ->where('is_active', true)
            ->when($floorFilter !== null && $floorFilter !== '', fn ($q) => $q->where('floor', $floorFilter))
            ->when($roomTypeFilter, fn ($q) => $q->where('room_type', $roomTypeFilter))
            ->when($roomStatusFilter, fn ($q) => $q->where('status', $roomStatusFilter))
            ->when($search, function ($q) use ($search) {
                $like = "%{$search}%";
                $q->where(function ($q) use ($like) {
                    $q->where('room_number', 'like', $like)
                        ->orWhere('room_type', 'like', $like)
                        ->orWhereHas('reservations', function ($r) use ($like) {
                            $r->where('reservation_number', 'like', $like)
                                ->orWhereHas('guest', fn ($g) => $g
                                    ->where('first_name', 'like', $like)
                                    ->orWhere('last_name', 'like', $like)
                                );
                        });
                });
            })
            ->with([
                'reservations' => function ($q) use ($today) {
                    $q->whereIn('status', [
                        ReservationStatus::CheckedIn,
                        ReservationStatus::Confirmed,
                        ReservationStatus::Pending,
                    ])
                        ->whereDate('check_out_date', '>=', $today)
                        ->with(['guest:id,first_name,last_name,email,phone', 'charges', 'payments'])
                        ->orderBy('check_in_date');
                },
            ])
            ->orderBy('floor')
            ->orderBy('room_number')
            ->get();

        $roomRack = $rooms->map(function (Room $room) use ($today) {
            $reservations = $room->reservations;

            $currentReservation = $reservations->firstWhere('status', ReservationStatus::CheckedIn);
            if ($currentReservation) {
                $currentReservation->append(['total_charges', 'total_paid', 'remaining_balance']);
            }

            $todayArrival = $reservations->filter(function (Reservation $r) use ($today) {
                return in_array($r->status, [ReservationStatus::Confirmed, ReservationStatus::Pending], true)
                    && $r->check_in_date->toDateString() === $today;
            })->first();
            if ($todayArrival) {
                $todayArrival->append(['total_charges', 'total_paid', 'remaining_balance']);
            }

            $todayDeparture = $reservations->filter(function (Reservation $r) use ($today) {
                return $r->status === ReservationStatus::CheckedIn
                    && $r->check_out_date->toDateString() === $today;
            })->first();
            if ($todayDeparture) {
                $todayDeparture->append(['total_charges', 'total_paid', 'remaining_balance']);
            }

            $upcomingReservation = $reservations->filter(function (Reservation $r) use ($today) {
                return in_array($r->status, [ReservationStatus::Confirmed, ReservationStatus::Pending], true)
                    && $r->check_in_date->toDateString() > $today;
            })->sortBy('check_in_date')->first();

            return [
                'id' => $room->id,
                'room_number' => $room->room_number,
                'room_type' => $room->room_type,
                'floor' => $room->floor,
                'capacity' => $room->capacity,
                'price_per_night' => $room->price_per_night,
                'status' => $room->status->value,
                'is_active' => $room->is_active,
                'is_ready' => $room->status === RoomStatus::Available,
                'current_reservation' => $currentReservation ? [
                    'id' => $currentReservation->id,
                    'reservation_number' => $currentReservation->reservation_number,
                    'status' => $currentReservation->status->value,
                    'check_in_date' => $currentReservation->check_in_date->toDateString(),
                    'check_out_date' => $currentReservation->check_out_date->toDateString(),
                    'guest' => $currentReservation->guest ? [
                        'id' => $currentReservation->guest->id,
                        'first_name' => $currentReservation->guest->first_name,
                        'last_name' => $currentReservation->guest->last_name,
                        'email' => $currentReservation->guest->email,
                        'phone' => $currentReservation->guest->phone,
                    ] : null,
                    'total_charges' => $currentReservation->total_charges,
                    'total_paid' => $currentReservation->total_paid,
                    'remaining_balance' => $currentReservation->remaining_balance,
                    'payment_status' => bccomp((string) $currentReservation->remaining_balance, '0.00', 2) <= 0 ? 'paid' : (bccomp((string) $currentReservation->total_paid, '0.00', 2) > 0 ? 'partially_paid' : 'unpaid'),
                ] : null,
                'today_arrival' => $todayArrival ? [
                    'id' => $todayArrival->id,
                    'reservation_number' => $todayArrival->reservation_number,
                    'status' => $todayArrival->status->value,
                    'check_in_date' => $todayArrival->check_in_date->toDateString(),
                    'check_out_date' => $todayArrival->check_out_date->toDateString(),
                    'adults' => $todayArrival->adults,
                    'children' => $todayArrival->children,
                    'guest' => $todayArrival->guest ? [
                        'id' => $todayArrival->guest->id,
                        'first_name' => $todayArrival->guest->first_name,
                        'last_name' => $todayArrival->guest->last_name,
                        'email' => $todayArrival->guest->email,
                        'phone' => $todayArrival->guest->phone,
                    ] : null,
                    'total_charges' => $todayArrival->total_charges,
                    'total_paid' => $todayArrival->total_paid,
                    'remaining_balance' => $todayArrival->remaining_balance,
                    'payment_status' => bccomp((string) $todayArrival->remaining_balance, '0.00', 2) <= 0 ? 'paid' : (bccomp((string) $todayArrival->total_paid, '0.00', 2) > 0 ? 'partially_paid' : 'unpaid'),
                    'can_check_in' => $room->status === RoomStatus::Available,
                ] : null,
                'today_departure' => $todayDeparture ? [
                    'id' => $todayDeparture->id,
                    'reservation_number' => $todayDeparture->reservation_number,
                    'status' => $todayDeparture->status->value,
                    'check_out_date' => $todayDeparture->check_out_date->toDateString(),
                    'guest' => $todayDeparture->guest ? [
                        'id' => $todayDeparture->guest->id,
                        'first_name' => $todayDeparture->guest->first_name,
                        'last_name' => $todayDeparture->guest->last_name,
                    ] : null,
                    'remaining_balance' => $todayDeparture->remaining_balance,
                    'payment_status' => bccomp((string) $todayDeparture->remaining_balance, '0.00', 2) <= 0 ? 'paid' : (bccomp((string) $todayDeparture->total_paid, '0.00', 2) > 0 ? 'partially_paid' : 'unpaid'),
                ] : null,
                'upcoming_reservation' => $upcomingReservation ? [
                    'id' => $upcomingReservation->id,
                    'reservation_number' => $upcomingReservation->reservation_number,
                    'check_in_date' => $upcomingReservation->check_in_date->toDateString(),
                    'check_out_date' => $upcomingReservation->check_out_date->toDateString(),
                    'guest_name' => $upcomingReservation->guest ? "{$upcomingReservation->guest->first_name} {$upcomingReservation->guest->last_name}" : 'Guest',
                ] : null,
            ];
        });

        // 3. Today's Arrivals List
        $arrivalsList = Reservation::query()
            ->with(['guest', 'room', 'charges', 'payments'])
            ->whereDate('check_in_date', $today)
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Pending, ReservationStatus::CheckedIn])
            ->when($search, function ($q) use ($search) {
                $like = "%{$search}%";
                $q->where(function ($q) use ($like) {
                    $q->where('reservation_number', 'like', $like)
                        ->orWhereHas('guest', fn ($g) => $g
                            ->where('first_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like)
                            ->orWhere('phone', 'like', $like)
                        )
                        ->orWhereHas('room', fn ($r) => $r->where('room_number', 'like', $like));
                });
            })
            ->orderBy('room_id')
            ->get();
        $arrivalsList->each->append(['total_charges', 'total_paid', 'remaining_balance']);

        // 4. Today's Departures List
        $departuresList = Reservation::query()
            ->with(['guest', 'room', 'charges', 'payments'])
            ->whereDate('check_out_date', $today)
            ->whereIn('status', [ReservationStatus::CheckedIn, ReservationStatus::CheckedOut])
            ->when($search, function ($q) use ($search) {
                $like = "%{$search}%";
                $q->where(function ($q) use ($like) {
                    $q->where('reservation_number', 'like', $like)
                        ->orWhereHas('guest', fn ($g) => $g
                            ->where('first_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like)
                            ->orWhere('phone', 'like', $like)
                        )
                        ->orWhereHas('room', fn ($r) => $r->where('room_number', 'like', $like));
                });
            })
            ->orderBy('room_id')
            ->get();
        $departuresList->each->append(['total_charges', 'total_paid', 'remaining_balance']);

        // 5. In-House Guests List
        $inHouseList = Reservation::query()
            ->with(['guest', 'room', 'charges', 'payments'])
            ->where('status', ReservationStatus::CheckedIn)
            ->when($search, function ($q) use ($search) {
                $like = "%{$search}%";
                $q->where(function ($q) use ($like) {
                    $q->where('reservation_number', 'like', $like)
                        ->orWhereHas('guest', fn ($g) => $g
                            ->where('first_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like)
                            ->orWhere('phone', 'like', $like)
                        )
                        ->orWhereHas('room', fn ($r) => $r->where('room_number', 'like', $like));
                });
            })
            ->orderBy('room_id')
            ->get();
        $inHouseList->each->append(['total_charges', 'total_paid', 'remaining_balance']);

        // 6. Exceptions / Attention Items
        $unreadyArrivals = $arrivalsList->filter(function (Reservation $r) {
            return in_array($r->status, [ReservationStatus::Confirmed, ReservationStatus::Pending], true)
                && $r->room
                && $r->room->status !== RoomStatus::Available;
        })->values();

        $unsettledDepartures = $departuresList->filter(function (Reservation $r) {
            return $r->status === ReservationStatus::CheckedIn
                && bccomp((string) $r->remaining_balance, '0.00', 2) > 0;
        })->values();

        $overstays = Reservation::query()
            ->with(['guest', 'room', 'charges', 'payments'])
            ->where('status', ReservationStatus::CheckedIn)
            ->whereDate('check_out_date', '<', $today)
            ->get();
        $overstays->each->append(['total_charges', 'total_paid', 'remaining_balance']);

        return Inertia::render('front-desk/index', [
            'today' => $today,
            'metrics' => [
                'arrivals_total' => $arrivalsCount,
                'arrivals_pending' => $arrivalsPendingCount,
                'arrivals_checked_in' => $arrivalsCheckedInCount,
                'arrivals_unready' => $unreadyArrivals->count(),
                'departures_total' => $departuresCount,
                'departures_pending' => $departuresPendingCount,
                'departures_checked_out' => $departuresCheckedOutCount,
                'departures_unsettled' => $unsettledDepartures->count(),
                'in_house_total' => $inHouseCount,
                'rooms_total' => $totalRooms,
                'rooms_available' => $availableRoomsCount,
                'rooms_occupied' => $occupiedRoomsCount,
                'rooms_cleaning' => $cleaningRoomsCount,
                'rooms_maintenance' => $maintenanceRoomsCount,
            ],
            'roomRack' => $roomRack,
            'arrivals' => $arrivalsList,
            'departures' => $departuresList,
            'inHouse' => $inHouseList,
            'attention' => [
                'unready_arrivals' => $unreadyArrivals,
                'unsettled_departures' => $unsettledDepartures,
                'overstays' => $overstays,
            ],
            'availableRoomsForMove' => $availableRoomsForMove,
            'allFloors' => $allFloors,
            'allRoomTypes' => $allRoomTypes,
            'canManage' => true,
            'canOverride' => $canOverride,
            'filters' => [
                'search' => $search,
                'floor' => $floorFilter,
                'room_type' => $roomTypeFilter,
                'room_status' => $roomStatusFilter,
                'tab' => $activeTab,
            ],
        ]);
    }
}
