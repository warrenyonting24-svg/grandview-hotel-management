<?php

namespace App\Http\Controllers;

use App\GuestIdType;
use App\Http\Requests\StoreGuestRequest;
use App\Http\Requests\UpdateGuestRequest;
use App\Http\Requests\UpdateGuestStatusRequest;
use App\Models\Guest;
use App\Models\User;
use App\UserRole;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GuestController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $guests = Guest::query()
            ->search($filters['search'] ?? null)
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $user = $request->user();

        return Inertia::render('guests/index', [
            'guests' => $guests,
            'filters' => $filters,
            'canManage' => $this->canManageGuests($user),
            'canToggleStatus' => $this->canToggleGuestStatus($user),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('guests/create', [
            'idTypes' => GuestIdType::cases(),
            'canToggleStatus' => false,
        ]);
    }

    public function store(StoreGuestRequest $request): RedirectResponse
    {
        Guest::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest created.')]);

        return to_route('guests.index');
    }

    public function edit(Request $request, Guest $guest): Response
    {
        return Inertia::render('guests/edit', [
            'guest' => $guest,
            'idTypes' => GuestIdType::cases(),
            'canToggleStatus' => $this->canToggleGuestStatus($request->user()),
        ]);
    }

    public function update(UpdateGuestRequest $request, Guest $guest): RedirectResponse
    {
        $guest->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Guest updated.')]);

        return to_route('guests.index');
    }

    public function updateStatus(UpdateGuestStatusRequest $request, Guest $guest): RedirectResponse
    {
        $guest->update($request->safe()->only(['is_active']));

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $guest->is_active ? __('Guest reactivated.') : __('Guest deactivated.'),
        ]);

        return back();
    }

    private function canManageGuests(?User $user): bool
    {
        return in_array($user?->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::FrontDesk,
        ], true);
    }

    private function canToggleGuestStatus(?User $user): bool
    {
        return $user?->role === UserRole::SuperAdmin;
    }
}
