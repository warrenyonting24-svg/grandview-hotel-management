<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreStaffRequest;
use App\Http\Requests\UpdateStaffRequest;
use App\Models\AuditLog;
use App\Models\User;
use App\Services\PermissionRegistry;
use App\UserRole;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    public function __construct(
        protected PermissionRegistry $permissionRegistry,
    ) {}

    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('staff.view') || $request->user()->can('users.view'), 403);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', 'string'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
        ]);

        $activeRoles = UserRole::activeCases();

        $staff = User::query()
            ->when($filters['search'] ?? null, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($filters['role'] ?? null, function ($query, $role) use ($activeRoles) {
                $parsed = UserRole::tryFrom($role);
                if ($parsed && in_array($parsed, $activeRoles, true)) {
                    $query->where('role', $parsed);
                }
            })
            ->when(isset($filters['status']), function ($query) use ($filters) {
                $query->where('is_active', $filters['status'] === 'active');
            })
            ->orderByRaw("CASE role
                WHEN 'administrator' THEN 1
                WHEN 'reservation_staff' THEN 2
                WHEN 'customer' THEN 3
                ELSE 4 END")
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (User $user) => $this->transformUser($user));

        return Inertia::render('staff/index', [
            'staff' => $staff,
            'filters' => $filters,
            'canCreate' => $request->user()->can('staff.create') || $request->user()->can('users.create'),
            'canUpdate' => $request->user()->can('staff.update') || $request->user()->can('users.edit'),
            'canDelete' => $request->user()->can('staff.delete') || $request->user()->can('users.delete'),
            'canDisable' => $request->user()->can('staff.disable'),
        ]);
    }

    public function create(Request $request): Response
    {
        abort_unless($request->user()->can('staff.create') || $request->user()->can('users.create'), 403);

        return Inertia::render('staff/create', [
            'allowedRoles' => $this->allowedRoles($request->user()),
            'groupedPermissions' => $this->groupedPermissions(),
        ]);
    }

    public function store(StoreStaffRequest $request): RedirectResponse
    {
        abort_unless($request->user()->can('staff.create') || $request->user()->can('users.create'), 403);

        $data = $request->safe()->except('permissions');
        $data['is_active'] = $data['is_active'] ?? true;

        $user = User::create($data);

        if ($request->has('permissions') && is_array($request->input('permissions'))) {
            $user->syncPermissions($request->input('permissions'));
        }

        AuditLog::record([
            'user_id' => $request->user()->id,
            'action' => 'staff.created',
            'auditable' => $user,
            'description' => "User {$user->name} ({$user->email}) created by {$request->user()->name}",
            'old_values' => [],
            'new_values' => [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role?->value,
                'is_active' => $user->is_active,
            ],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('User created successfully.')]);

        return to_route('staff.index');
    }

    public function show(Request $request, User $user): Response
    {
        abort_unless($request->user()->can('staff.view') || $request->user()->can('users.view'), 403);

        $user->load(['roles', 'permissions']);

        $logs = AuditLog::query()
            ->where(function ($query) use ($user) {
                $query->where('user_id', $user->id)
                    ->orWhere(function ($q) use ($user) {
                        $q->where('auditable_type', User::class)
                            ->where('auditable_id', $user->id);
                    });
            })
            ->latest()
            ->take(8)
            ->get();

        return Inertia::render('staff/show', [
            'staffUser' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'is_active' => $user->is_active,
                'avatar' => $user->avatar,
                'email_verified_at' => $user->email_verified_at?->toIso8601String(),
                'created_at' => $user->created_at?->toIso8601String(),
                'updated_at' => $user->updated_at?->toIso8601String(),
                'roles' => $user->roles->pluck('name')->all(),
                'direct_permissions' => $user->permissions->pluck('name')->all(),
                'role_permissions' => $user->getPermissionsViaRoles()->pluck('name')->all(),
                'all_permissions' => $user->getAllPermissions()->pluck('name')->all(),
            ],
            'groupedPermissions' => $this->groupedPermissions(),
            'recentLogs' => $logs->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'description' => $log->description,
                'created_at' => $log->created_at?->toIso8601String(),
            ]),
            'canUpdate' => $request->user()->can('staff.update') || $request->user()->can('users.edit'),
            'canDelete' => $request->user()->can('staff.delete') || $request->user()->can('users.delete'),
            'canDisable' => $request->user()->can('staff.disable'),
        ]);
    }

    public function edit(Request $request, User $user): Response
    {
        abort_unless($request->user()->can('staff.update') || $request->user()->can('users.edit'), 403);

        abort_if(
            $user->isAdministrator() && ! $request->user()->isAdministrator(),
            403,
            'You are not authorised to edit this account.',
        );

        $user->load(['roles', 'permissions']);

        return Inertia::render('staff/edit', [
            'staffUser' => $this->transformUser($user),
            'allowedRoles' => $this->allowedRoles($request->user()),
            'groupedPermissions' => $this->groupedPermissions(),
            'userDirectPermissions' => $user->permissions->pluck('name')->all(),
            'rolePermissions' => $user->getPermissionsViaRoles()->pluck('name')->all(),
        ]);
    }

    public function update(UpdateStaffRequest $request, User $user): RedirectResponse
    {
        abort_unless($request->user()->can('staff.update') || $request->user()->can('users.edit'), 403);

        abort_if(
            $user->isAdministrator() && ! $request->user()->isAdministrator(),
            403,
            'You are not authorised to edit this account.',
        );

        $data = $request->safe()->except(['password', 'permissions']);

        if (filled($request->password)) {
            $data['password'] = $request->password;
        }

        $oldData = [
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role?->value,
            'is_active' => $user->is_active,
        ];

        $user->update($data);

        if ($request->has('permissions') && is_array($request->input('permissions'))) {
            $user->syncPermissions($request->input('permissions'));
        }

        AuditLog::record([
            'user_id' => $request->user()->id,
            'action' => 'staff.updated',
            'auditable' => $user,
            'description' => "User {$user->name} updated by {$request->user()->name}",
            'old_values' => $oldData,
            'new_values' => [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role?->value,
                'is_active' => $user->is_active,
            ],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Staff member updated.')]);

        return to_route('staff.index');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();

        abort_unless($actor->can('staff.delete') || $actor->can('users.delete'), 403);

        abort_if(
            $user->id === $actor->id,
            422,
            'You cannot delete your own account.',
        );

        if ($user->isAdministrator() && $user->is_active) {
            $activeAdminCount = User::where('role', UserRole::Administrator)
                ->where('is_active', true)
                ->count();

            if ($activeAdminCount <= 1) {
                abort(422, 'Cannot delete the only remaining active administrator account.');
            }
        }

        $oldData = [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role?->value,
            'is_active' => $user->is_active,
        ];

        AuditLog::record([
            'user_id' => $actor->id,
            'action' => 'staff.deleted',
            'auditable' => $user,
            'description' => "Account {$user->name} ({$user->email}) deleted by {$actor->name}",
            'old_values' => $oldData,
            'new_values' => [],
        ]);

        $user->roles()->detach();
        $user->permissions()->detach();
        $user->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('User deleted successfully.'),
        ]);

        return to_route('staff.index');
    }

    public function toggleStatus(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();

        abort_unless($actor->can('staff.disable'), 403);

        if ($user->isAdministrator() && $user->is_active) {
            $activeAdminCount = User::where('role', UserRole::Administrator)
                ->where('is_active', true)
                ->count();

            if ($activeAdminCount <= 1) {
                Inertia::flash('toast', [
                    'type' => 'error',
                    'message' => __('Cannot deactivate the only remaining active administrator account.'),
                ]);

                return back()->withErrors([
                    'status' => 'Cannot deactivate the only remaining active administrator account.',
                ]);
            }
        }

        abort_if(
            $user->id === $actor->id,
            422,
            'You cannot change the status of your own account.',
        );

        $oldStatus = $user->is_active;
        $user->update(['is_active' => ! $user->is_active]);

        AuditLog::record([
            'user_id' => $actor->id,
            'action' => 'staff.status_toggled',
            'auditable' => $user,
            'description' => "Account {$user->name} ".($user->is_active ? 'reactivated' : 'deactivated')." by {$actor->name}",
            'old_values' => ['is_active' => $oldStatus],
            'new_values' => ['is_active' => $user->is_active],
        ]);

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
            'avatar' => $user->avatar,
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
        $roles = $actor->isAdministrator()
            ? UserRole::activeCases()
            : [
                UserRole::ReservationStaff,
                UserRole::Customer,
            ];

        return array_map(
            fn (UserRole $role) => ['value' => $role->value, 'label' => $role->label()],
            $roles,
        );
    }

    /**
     * Return grouped permissions for selection matrix and display.
     *
     * @return array<string, array<string, string>>
     */
    private function groupedPermissions(): array
    {
        return $this->permissionRegistry->getGroupedPermissions();
    }
}
