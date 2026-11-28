<?php

namespace App\Http\Controllers;

use App\GuestIdType;
use App\Http\Requests\StoreGuestRequest;
use App\Http\Requests\UpdateGuestRequest;
use App\Http\Requests\UpdateGuestStatusRequest;
use App\Http\Requests\UpdateGuestStayDetailsRequest;
use App\Models\Guest;
use App\Models\Reservation;
use App\Models\User;
use App\PaymentStatus;
use App\ReservationStatus;
use App\Services\GuestService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class GuestController extends Controller
{
    public function __construct(
        protected GuestService $guestService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Guest::class);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $guests = Guest::query()
            ->search($filters['search'] ?? null)
            ->withCount('reservations')
            ->with(['reservations' => fn ($q) => $q->latest('check_in_date')->take(1)->select(['id', 'guest_id', 'room_id', 'check_in_date', 'check_out_date', 'status'])])
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $user = $request->user();

        return Inertia::render('guests/index', [
            'guests' => $guests,
            'filters' => $filters,
            'canView' => $user?->can('viewAny', Guest::class) ?? false,
            'canCreate' => $user?->can('create', Guest::class) ?? false,
            'canEdit' => $this->canManageGuests($user),
            'canManage' => $this->canManageGuests($user),
            'canUpdateStayDetails' => ($user?->can('reservations.update') || $this->canManageGuests($user)) ?? false,
            'canToggleStatus' => $this->canToggleGuestStatus($user),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', Guest::class);

        return Inertia::render('guests/create', [
            'idTypes' => GuestIdType::cases(),
            'canToggleStatus' => false,
        ]);
    }

    public function store(StoreGuestRequest $request): RedirectResponse
    {
        Gate::authorize('create', Guest::class);

        $validated = $request->validated();
        $confirmDuplicate = $request->boolean('confirm_duplicate');

        if (! $confirmDuplicate) {
            $duplicates = $this->guestService->findPotentialDuplicatesForInput($validated);
            if ($duplicates->isNotEmpty()) {
                return back()
                    ->withInput()
                    ->with('potential_duplicates', $duplicates->values()->all());
            }
        }

        unset($validated['confirm_duplicate']);
        $guest = Guest::create($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest profile created successfully.')]);

        return to_route('guests.index');
    }

    public function show(Request $request, Guest $guest): Response
    {
        Gate::authorize('view', $guest);

        $today = Carbon::today()->toDateString();

        $allReservations = $guest->reservations()
            ->with([
                'room',
                'payments',
            ])
            ->orderByDesc('check_in_date')
            ->get();

        $currentReservation = $allReservations->first(function (Reservation $r) use ($today): bool {
            return $r->status === ReservationStatus::Confirmed
                && $r->check_in_date->toDateString() <= $today
                && $r->check_out_date->toDateString() > $today;
        });
        $upcomingReservation = $allReservations->filter(fn (Reservation $r) => in_array($r->status, [ReservationStatus::Confirmed, ReservationStatus::Pending], true) && $r->check_in_date->toDateString() >= $today)
            ->sortBy('check_in_date')
            ->first();

        $roomMoves = collect();

        // Aggregate financial history using BCMath
        $totalCharges = '0.00';
        $totalPaid = '0.00';

        foreach ($allReservations as $res) {
            if ($res->status !== ReservationStatus::Cancelled) {
                $totalCharges = bcadd($totalCharges, (string) $res->total_amount, 2);
            }
            foreach ($res->payments as $p) {
                if ($p->status === PaymentStatus::Paid) {
                    $totalPaid = bcadd($totalPaid, (string) $p->amount, 2);
                }
            }
        }

        $outstandingBalance = bcsub($totalCharges, $totalPaid, 2);
        if (bccomp($outstandingBalance, '0.00', 2) < 0) {
            $outstandingBalance = '0.00';
        }

        // Aggregate stay stats
        $totalStays = $allReservations->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Completed])->count();
        $completedCount = $allReservations->where('status', ReservationStatus::Completed)->count();
        $upcomingCount = $allReservations->filter(fn (Reservation $r) => in_array($r->status, [ReservationStatus::Confirmed, ReservationStatus::Pending], true) && $r->check_in_date->toDateString() >= $today)->count();
        $cancellationCount = $allReservations->where('status', ReservationStatus::Cancelled)->count();
        $noShowCount = 0;

        $lastStay = $allReservations->whereIn('status', [ReservationStatus::Completed, ReservationStatus::Confirmed])->first();

        // Paginate reservation history
        $reservationsPaginated = $guest->reservations()
            ->with(['room', 'payments'])
            ->orderByDesc('check_in_date')
            ->paginate(10)
            ->withQueryString();

        $reservationsPaginated->getCollection()->each->append([
            'total_charges',
            'room_charges',
            'additional_charges',
            'total_paid',
            'remaining_balance',
        ]);

        // Potential duplicates for this guest
        $potentialDuplicates = $this->guestService->findDuplicatesFor($guest);

        return Inertia::render('guests/show', [
            'guest' => $guest,
            'reservations' => $reservationsPaginated,
            'currentReservation' => $currentReservation,
            'upcomingReservation' => $upcomingReservation,
            'roomMoves' => $roomMoves,
            'stats' => [
                'total_stays' => $totalStays,
                'completed_stays' => $completedCount,
                'completed_count' => $completedCount,
                'total_reservations' => $allReservations->count(),
                'current_stay' => $currentReservation !== null,
                'upcoming_count' => $upcomingCount,
                'cancellations_count' => $cancellationCount,
                'cancellation_count' => $cancellationCount,
                'no_shows_count' => $noShowCount,
                'no_show_count' => $noShowCount,
                'last_stay' => $lastStay?->check_in_date,
            ],
            'financials' => [
                'total_charges' => $totalCharges,
                'total_paid' => $totalPaid,
                'outstanding_balance' => $outstandingBalance,
            ],
            'potentialDuplicates' => $potentialDuplicates,
            'canView' => $request->user()?->can('view', $guest) ?? false,
            'canEdit' => $request->user()?->can('update', $guest) ?? false,
            'canManage' => $request->user()?->can('update', $guest) ?? false,
            'canUpdateStayDetails' => $request->user()?->can('updateStayDetails', $guest) ?? false,
            'canCreateReservation' => $request->user()?->can('reservations.create') ?? false,
            'canMerge' => $request->user()?->can('merge', $guest) ?? false,
            'canToggleStatus' => $this->canToggleGuestStatus($request->user()),
        ]);
    }

    public function edit(Request $request, Guest $guest): Response
    {
        Gate::authorize('update', $guest);

        return Inertia::render('guests/edit', [
            'guest' => $guest,
            'idTypes' => GuestIdType::cases(),
            'canToggleStatus' => $this->canToggleGuestStatus($request->user()),
        ]);
    }

    public function update(UpdateGuestRequest $request, Guest $guest): RedirectResponse
    {
        Gate::authorize('update', $guest);

        $guest->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest updated.')]);

        return to_route('guests.show', $guest);
    }

    public function updateStayDetails(UpdateGuestStayDetailsRequest $request, Guest $guest): RedirectResponse
    {
        Gate::authorize('updateStayDetails', $guest);

        $guest->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Guest stay details and operational preferences updated.'),
        ]);

        return back();
    }

    public function updateStatus(UpdateGuestStatusRequest $request, Guest $guest): RedirectResponse
    {
        Gate::authorize('updateStatus', $guest);

        $guest->update($request->safe()->only(['is_active']));

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $guest->is_active ? __('Guest reactivated.') : __('Guest deactivated.'),
        ]);

        return back();
    }

    public function checkDuplicate(Request $request): JsonResponse
    {
        $duplicates = $this->guestService->findPotentialDuplicatesForInput(
            $request->all(),
            $request->input('ignore_guest_id') ? (int) $request->input('ignore_guest_id') : null
        );

        return response()->json([
            'duplicates' => $duplicates,
        ]);
    }

    private function canManageGuests(?User $user): bool
    {
        return $user?->can('customers.update') ?? false;
    }

    private function canToggleGuestStatus(?User $user): bool
    {
        return $user?->isAdministrator() || ($user?->can('customers.disable') ?? false);
    }
}
