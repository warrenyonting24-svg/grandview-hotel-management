<?php

namespace App\Http\Controllers;

use App\FolioChargeStatus;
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
use Illuminate\Validation\ValidationException;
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
            'canEdit' => $user?->can('guests.update') ?? false,
            'canManage' => $user?->can('guests.update') ?? false,
            'canUpdateStayDetails' => ($user?->can('reservations.update') || $user?->can('guests.update_stay_details')) ?? false,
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

        $guest->load([
            'mergedInto:id,first_name,last_name',
            'mergesAsSurviving.sourceGuest',
            'mergesAsSurviving.user:id,name',
        ]);

        $today = Carbon::today()->toDateString();

        $allReservations = $guest->reservations()
            ->with([
                'room',
                'charges',
                'payments',
                'roomMoves.fromRoom',
                'roomMoves.toRoom',
                'roomMoves.user:id,name',
            ])
            ->orderByDesc('check_in_date')
            ->get();

        $currentReservation = $allReservations->firstWhere('status', ReservationStatus::CheckedIn);
        $upcomingReservation = $allReservations->filter(fn (Reservation $r) => in_array($r->status, [ReservationStatus::Confirmed, ReservationStatus::Pending], true) && $r->check_in_date >= $today)
            ->sortBy('check_in_date')
            ->first();

        // Extract room move history across all guest reservations
        $roomMoves = $allReservations->flatMap(function (Reservation $r) {
            return $r->roomMoves->map(function ($m) use ($r) {
                return [
                    'id' => $m->id,
                    'reservation_id' => $r->id,
                    'reservation_number' => $r->reservation_number,
                    'from_room_number' => $m->fromRoom?->room_number ?? '—',
                    'to_room_number' => $m->toRoom?->room_number ?? '—',
                    'moved_at' => $m->moved_at?->toIso8601String(),
                    'moved_by' => $m->user?->name ?? 'Staff',
                    'reason' => $m->reason,
                    'notes' => $m->notes,
                ];
            });
        })->values();

        // Aggregate financial history using BCMath
        $totalCharges = '0.00';
        $totalPaid = '0.00';

        foreach ($allReservations as $res) {
            foreach ($res->charges as $c) {
                if ($c->status === FolioChargeStatus::Active) {
                    $totalCharges = bcadd($totalCharges, (string) $c->total_amount, 2);
                }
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
        $totalStays = $allReservations->whereIn('status', [ReservationStatus::CheckedIn, ReservationStatus::CheckedOut])->count();
        $completedCount = $allReservations->where('status', ReservationStatus::CheckedOut)->count();
        $upcomingCount = $allReservations->filter(fn (Reservation $r) => in_array($r->status, [ReservationStatus::Confirmed, ReservationStatus::Pending], true) && $r->check_in_date >= $today)->count();
        $cancellationCount = $allReservations->where('status', ReservationStatus::Cancelled)->count();
        $noShowCount = $allReservations->where('status', ReservationStatus::NoShow)->count();

        $lastStay = $allReservations->whereIn('status', [ReservationStatus::CheckedOut, ReservationStatus::CheckedIn])->first();

        // Paginate reservation history
        $reservationsPaginated = $guest->reservations()
            ->with(['room', 'charges', 'payments'])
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

    public function merge(Request $request, Guest $guest): RedirectResponse
    {
        Gate::authorize('merge', $guest);

        $validated = $request->validate([
            'source_guest_id' => ['nullable', 'integer', 'exists:guests,id'],
            'target_guest_id' => ['nullable', 'integer', 'exists:guests,id'],
            'confirm' => ['nullable', 'boolean'],
            'reason' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        if ($request->has('confirm') && ! $request->boolean('confirm')) {
            throw ValidationException::withMessages([
                'confirm' => 'Explicit confirmation is required to execute a profile merge.',
            ]);
        }

        if (empty($validated['source_guest_id']) && empty($validated['target_guest_id'])) {
            throw ValidationException::withMessages([
                'source_guest_id' => 'Either a source guest or target guest ID must be specified.',
            ]);
        }

        if (! empty($validated['source_guest_id'])) {
            $sourceGuest = Guest::query()->whereKey($validated['source_guest_id'])->firstOrFail();
            $survivingGuest = $guest;
        } else {
            $sourceGuest = $guest;
            $survivingGuest = Guest::query()->whereKey($validated['target_guest_id'])->firstOrFail();
        }

        if ($sourceGuest->id === $survivingGuest->id) {
            throw ValidationException::withMessages([
                'source_guest_id' => 'A guest profile cannot be merged into itself.',
            ]);
        }

        $this->guestService->merge(
            sourceGuest: $sourceGuest,
            survivingGuest: $survivingGuest,
            staffUser: $request->user(),
            reason: $validated['reason'],
            notes: $validated['notes'] ?? null,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Guest profile :source merged into :target successfully.', [
                'source' => $sourceGuest->full_name,
                'target' => $survivingGuest->full_name,
            ]),
        ]);

        return to_route('guests.show', $survivingGuest);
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
        return $user?->can('guests.update') ?? false;
    }

    private function canToggleGuestStatus(?User $user): bool
    {
        return $user?->isSuperAdmin() || ($user?->can('staff.disable') ?? false);
    }
}
