<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreStaffRequest;
use App\Http\Requests\UpdateStaffRequest;
use App\Models\User;
use App\UserRole;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    /** @var list<UserRole> */
    private const ACTIVE_ROLES = [
        UserRole::SuperAdmin,
        UserRole::Admin,
        UserRole::FrontDesk,
        UserRole::Customer,
    ];

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', 'string'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
        ]);

        $staff = User::query()
            ->when($filters['search'] ?? null, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($filters['role'] ?? null, function ($query, $role) {
                $parsed = UserRole::tryFrom($role);
                if ($parsed && in_array($parsed, self::ACTIVE_ROLES, true)) {
                    $query->where('role', $parsed);
                }
            })
            ->when(isset($filters['status']), function ($query) use ($filters) {
                $query->where('is_active', $filters['status'] === 'active');
            })
            ->orderByRaw("CASE role WHEN 'super_admin' THEN 1 WHEN 'admin' THEN 2 WHEN 'customer' THEN 3 ELSE 4 END")
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (User $user) => $this->transformUser($user));

        return Inertia::render('staff/index', [
            'staff' => $staff,
            'filters' => $filters,
        ]);
    }

    public function create(Request $request): Response
    {
        return Inertia::render('staff/create', [
            'allowedRoles' => $this->allowedRoles($request->user()),
        ]);
    }

    public function store(StoreStaffRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['is_active'] = $data['is_active'] ?? true;

        User::create($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Staff member created.')]);

        return to_route('staff.index');
    }

    public function edit(Request $request, User $user): Response
    {
        abort_if(
            ! $request->user()->isSuperAdmin() && $user->isSuperAdmin(),
            403,
            'You are not authorised to edit this account.',
        );

        return Inertia::render('staff/edit', [
            'staffUser' => $this->transformUser($user),
            'allowedRoles' => $this->allowedRoles($request->user()),
        ]);
    }

    public function update(UpdateStaffRequest $request, User $user): RedirectResponse
    {
        $data = $request->safe()->except('password');

        if (filled($request->password)) {
            $data['password'] = $request->password;
        }

        $user->update($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Staff member updated.')]);

        return to_route('staff.index');
    }

    public function toggleStatus(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();

        abort_if(
            ! $actor->isSuperAdmin() && $user->isSuperAdmin(),
            403,
            'You are not authorised to change this account status.',
        );

        if ($user->isSuperAdmin() && $user->is_active) {
            $activeSuperAdminCount = User::where('role', UserRole::SuperAdmin)
                ->where('is_active', true)
                ->count();

            if ($activeSuperAdminCount <= 1) {
                Inertia::flash('toast', [
                    'type' => 'error',
                    'message' => __('Cannot deactivate the only remaining active super admin account.'),
                ]);

                return back()->withErrors([
                    'status' => 'Cannot deactivate the only remaining active super admin account.',
                ]);
            }
        }

        $user->update(['is_active' => ! $user->is_active]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $user->is_active
                ? __('Account reactivated.')
                : __('Account deactivated.'),
        ]);

        return back();
    }

    /**
     * Return a safe user representation without sensitive fields.
     *
     * @return array<string, mixed>
     */
    private function transformUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'is_active' => $user->is_active,
            'created_at' => $user->created_at?->toIso8601String(),
        ];
    }

    /**
     * Return the allowed roles for a given actor.
     *
     * @return list<array{value: string, label: string}>
     */
    private function allowedRoles(User $actor): array
    {
        $roles = $actor->isSuperAdmin()
            ? self::ACTIVE_ROLES
            : [UserRole::Admin, UserRole::Customer];

        return array_map(
            fn (UserRole $role) => ['value' => $role->value, 'label' => ucfirst(str_replace('_', ' ', $role->value))],
            $roles,
        );
    }
}
