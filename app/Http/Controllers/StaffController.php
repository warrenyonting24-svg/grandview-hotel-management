<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreStaffRequest;
use App\Http\Requests\UpdateStaffRequest;
use App\Models\AuditLog;
use App\Models\User;
use App\UserRole;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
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
                WHEN 'super_admin' THEN 1
                WHEN 'manager' THEN 2
                WHEN 'front_desk' THEN 3
                WHEN 'housekeeping' THEN 4
                WHEN 'finance' THEN 5
                WHEN 'reservations' THEN 6
                WHEN 'admin' THEN 7
                WHEN 'customer' THEN 8
                ELSE 9 END")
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
            ! $request->user()->isSuperAdmin() && $user->isSuperAdmin(),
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
            ! $request->user()->isSuperAdmin() && $user->isSuperAdmin(),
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

        abort_if(
            ! $actor->isSuperAdmin() && $user->isSuperAdmin(),
            403,
            'You are not authorised to delete this account.',
        );

        if ($user->isSuperAdmin()) {
            $superAdminCount = User::where('role', UserRole::SuperAdmin)->count();
            abort_if(
                $superAdminCount <= 1,
                422,
                'Cannot delete the only remaining super admin account.',
            );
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
        $roles = $actor->isSuperAdmin()
            ? UserRole::activeCases()
            : [
                UserRole::Manager,
                UserRole::FrontDesk,
                UserRole::Housekeeping,
                UserRole::Finance,
                UserRole::Admin,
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
        return [
            'Reservations' => [
                'reservations.view' => 'View Reservations',
                'reservations.create' => 'Create Reservations',
                'reservations.update' => 'Update Reservations',
                'reservations.cancel' => 'Cancel Reservations',
                'reservations.confirm' => 'Confirm Reservations',
                'manage reservations' => 'Manage Reservations',
            ],
            'Guests' => [
                'guests.view' => 'View Guests',
                'guests.create' => 'Create Guests',
                'guests.update' => 'Update Guests',
                'guests.update_stay_details' => 'Update Stay Details & Notes',
                'guests.merge' => 'Merge Guests',
                'manage guests' => 'Manage Guests',
            ],
            'Front Desk Operations' => [
                'checkin.perform' => 'Perform Check-In',
                'checkout.perform' => 'Perform Check-Out',
                'room_move.perform' => 'Perform Room Move',
                'no_show.perform' => 'Mark Reservation No-Show',
                'manage check-ins' => 'Manage Check-Ins',
                'manage check-outs' => 'Manage Check-Outs',
            ],
            'Rooms' => [
                'rooms.view' => 'View Rooms Inventory',
                'rooms.create' => 'Create Rooms',
                'rooms.update' => 'Update Rooms',
                'rooms.status_update' => 'Change Room Status',
                'manage rooms' => 'Manage Rooms',
            ],
            'Housekeeping' => [
                'housekeeping.view' => 'View Housekeeping Rack',
                'housekeeping.status_update' => 'Update Cleaning Status',
            ],
            'Folio and Billing' => [
                'folio.view' => 'View Guest Folios',
                'folio.charge' => 'Post Folio Charges',
            ],
            'Payments' => [
                'payment.view' => 'View Payments',
                'payment.create' => 'Record Payments',
                'payment.verify' => 'Verify Payments',
                'payment.refund' => 'Process Refunds',
                'payment.refund_high_value' => 'Approve High-Value Refunds',
                'cash.reconcile' => 'Cash Reconciliation & Shift Closing',
                'manage payments' => 'Manage Payments',
            ],
            'Reports' => [
                'reports.view' => 'View Reports',
                'reports.financial' => 'View Financial Reports',
                'reports.operational' => 'View Operational Reports',
                'reports.export' => 'Export Financial Reports',
                'view reports' => 'View System Reports',
            ],
            'Night Audit' => [
                'night_audit.view' => 'View Night Audit Runs',
                'night_audit.run' => 'Execute Night Audit',
            ],
            'Documents' => [
                'documents.view' => 'View Registration Cards & Invoices',
                'documents.print' => 'Print Receipts & Cards',
            ],
            'Staff and User Management' => [
                'staff.view' => 'View Users/Staff',
                'staff.create' => 'Create Users/Staff',
                'staff.update' => 'Edit Users/Staff',
                'staff.delete' => 'Delete Users/Staff',
                'staff.disable' => 'Disable/Reactivate Users',
                'users.view' => 'View Users (CRUD)',
                'users.create' => 'Create Users (CRUD)',
                'users.edit' => 'Edit Users (CRUD)',
                'users.delete' => 'Delete Users (CRUD)',
                'manage staff' => 'Manage Staff Operations',
            ],
            'Roles and Access Control' => [
                'roles.view' => 'View Roles',
                'roles.create' => 'Create Roles',
                'roles.update' => 'Edit Roles',
                'roles.delete' => 'Delete Roles',
                'permissions.view' => 'View Permissions',
                'permissions.assign' => 'Assign Direct Permissions',
            ],
            'Dashboard & Core' => [
                'view dashboard' => 'Access Staff Dashboard',
                'settings.view' => 'View System Settings',
                'settings.update' => 'Update System Settings',
                'manage settings' => 'Manage System Settings',
            ],
        ];
    }
}
