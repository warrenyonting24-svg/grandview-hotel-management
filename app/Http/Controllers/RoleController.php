<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RoleController extends Controller
{
    /**
     * Display a listing of all Spatie roles and their assigned permissions.
     */
    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('roles.view'), 403);

        $roles = Role::query()
            ->withCount(['users', 'permissions'])
            ->with('permissions')
            ->orderByRaw("CASE name
                WHEN 'super_admin' THEN 1
                WHEN 'admin' THEN 2
                WHEN 'manager' THEN 3
                WHEN 'front_desk' THEN 4
                WHEN 'housekeeping' THEN 5
                WHEN 'finance' THEN 6
                WHEN 'customer' THEN 7
                ELSE 8 END")
            ->orderBy('name')
            ->get()
            ->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'label' => $this->formatRoleLabel($role->name),
                'users_count' => $role->users_count,
                'permissions_count' => $role->permissions_count,
                'permissions' => $role->permissions->pluck('name')->all(),
                'is_system' => in_array($role->name, ['super_admin', 'admin', 'manager', 'front_desk', 'housekeeping', 'finance', 'customer'], true),
                'created_at' => $role->created_at?->toIso8601String(),
            ]);

        return Inertia::render('roles/index', [
            'roles' => $roles,
            'groupedPermissions' => $this->groupedPermissions(),
            'totalPermissionsCount' => Permission::count(),
            'canCreate' => $request->user()->can('roles.create'),
            'canUpdate' => $request->user()->can('roles.update'),
            'canDelete' => $request->user()->can('roles.delete'),
        ]);
    }

    /**
     * Show the form for creating a new role.
     */
    public function create(Request $request): Response
    {
        abort_unless($request->user()->can('roles.create'), 403);

        return Inertia::render('roles/create', [
            'groupedPermissions' => $this->groupedPermissions(),
        ]);
    }

    /**
     * Store a newly created role in the database.
     */
    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()->can('roles.create'), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50', 'alpha_dash', Rule::unique('roles', 'name')],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ]);

        $role = Role::create([
            'name' => strtolower($validated['name']),
            'guard_name' => 'web',
        ]);

        if (! empty($validated['permissions'])) {
            $role->syncPermissions($validated['permissions']);
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        AuditLog::record([
            'user_id' => $request->user()->id,
            'action' => 'role.created',
            'auditable' => $role,
            'description' => "Role '{$role->name}' created with ".count($validated['permissions'] ?? [])." permissions by {$request->user()->name}",
            'old_values' => [],
            'new_values' => [
                'name' => $role->name,
                'permissions' => $validated['permissions'] ?? [],
            ],
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __("Role '{$role->name}' created successfully."),
        ]);

        return to_route('roles.index');
    }

    /**
     * Show the form for editing an existing role.
     */
    public function edit(Request $request, Role $role): Response
    {
        abort_unless($request->user()->can('roles.update'), 403);

        $role->load('permissions');

        return Inertia::render('roles/edit', [
            'role' => [
                'id' => $role->id,
                'name' => $role->name,
                'label' => $this->formatRoleLabel($role->name),
                'is_system' => in_array($role->name, ['super_admin', 'admin', 'manager', 'front_desk', 'housekeeping', 'finance', 'customer'], true),
            ],
            'assignedPermissions' => $role->permissions->pluck('name')->all(),
            'groupedPermissions' => $this->groupedPermissions(),
            'canDelete' => $request->user()->can('roles.delete') && ! in_array($role->name, ['super_admin', 'admin', 'manager', 'front_desk', 'housekeeping', 'finance', 'customer'], true),
        ]);
    }

    /**
     * Update an existing role and its permissions.
     */
    public function update(Request $request, Role $role): RedirectResponse
    {
        abort_unless($request->user()->can('roles.update'), 403);

        $isSystem = in_array($role->name, ['super_admin', 'admin', 'manager', 'front_desk', 'housekeeping', 'finance', 'customer'], true);

        $validated = $request->validate([
            'name' => $isSystem
                ? ['nullable', 'string']
                : ['required', 'string', 'max:50', 'alpha_dash', Rule::unique('roles', 'name')->ignore($role->id)],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ]);

        $oldPermissions = $role->permissions()->pluck('name')->all();

        if (! $isSystem && filled($validated['name'] ?? null)) {
            $role->name = strtolower($validated['name']);
            $role->save();
        }

        // Prevent stripping super_admin of critical permissions
        if ($role->name === 'super_admin' && empty($validated['permissions'])) {
            return back()->withErrors(['permissions' => 'Super Admin role must retain permissions.']);
        }

        $role->syncPermissions($validated['permissions'] ?? []);

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        AuditLog::record([
            'user_id' => $request->user()->id,
            'action' => 'role.updated',
            'auditable' => $role,
            'description' => "Role '{$role->name}' permissions updated by {$request->user()->name}",
            'old_values' => ['permissions' => $oldPermissions],
            'new_values' => ['permissions' => $validated['permissions'] ?? []],
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __("Role '{$role->name}' updated successfully."),
        ]);

        return to_route('roles.index');
    }

    /**
     * Delete a custom role from the system.
     */
    public function destroy(Request $request, Role $role): RedirectResponse
    {
        abort_unless($request->user()->can('roles.delete'), 403);

        $isSystem = in_array($role->name, ['super_admin', 'admin', 'manager', 'front_desk', 'housekeeping', 'finance', 'customer'], true);

        abort_if($isSystem, 422, 'Core hotel system roles cannot be deleted.');

        if ($role->users()->count() > 0) {
            return back()->withErrors([
                'role' => "Cannot delete role '{$role->name}' because {$role->users()->count()} user(s) currently hold this role.",
            ]);
        }

        $roleName = $role->name;

        AuditLog::record([
            'user_id' => $request->user()->id,
            'action' => 'role.deleted',
            'auditable' => $role,
            'description' => "Role '{$roleName}' deleted by {$request->user()->name}",
            'old_values' => ['name' => $roleName],
            'new_values' => [],
        ]);

        $role->permissions()->detach();
        $role->delete();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __("Role '{$roleName}' deleted successfully."),
        ]);

        return to_route('roles.index');
    }

    /**
     * Format a slug role name to Title Case label.
     */
    private function formatRoleLabel(string $name): string
    {
        return match ($name) {
            'super_admin' => 'Super Admin',
            'admin' => 'Admin',
            'manager' => 'Manager',
            'front_desk' => 'Front Desk',
            'housekeeping' => 'Housekeeping',
            'finance' => 'Finance',
            'customer' => 'Customer',
            default => ucwords(str_replace(['_', '-'], ' ', $name)),
        };
    }

    /**
     * Return grouped permissions for matrix display.
     *
     * @return array<string, array<string, string>>
     */
    private function groupedPermissions(): array
    {
        return [
            'Users & Staff' => [
                'staff.view' => 'View Users/Staff',
                'staff.create' => 'Create Users/Staff',
                'staff.update' => 'Edit Users/Staff',
                'staff.delete' => 'Delete Users/Staff',
                'staff.disable' => 'Disable/Reactivate Users',
                'users.view' => 'View Users (CRUD)',
                'users.create' => 'Create Users (CRUD)',
                'users.edit' => 'Edit Users (CRUD)',
                'users.delete' => 'Delete Users (CRUD)',
            ],
            'Roles & Permissions' => [
                'roles.view' => 'View Roles',
                'roles.create' => 'Create Roles',
                'roles.update' => 'Edit Roles',
                'roles.delete' => 'Delete Roles',
                'permissions.view' => 'View Permissions',
                'permissions.assign' => 'Assign Direct Permissions',
            ],
            'Reservations' => [
                'reservations.view' => 'View Reservations',
                'reservations.create' => 'Create Reservations',
                'reservations.update' => 'Update Reservations',
                'reservations.cancel' => 'Cancel Reservations',
                'reservations.confirm' => 'Confirm Reservations',
            ],
            'Guests' => [
                'guests.view' => 'View Guests',
                'guests.create' => 'Create Guests',
                'guests.update' => 'Update Guests',
                'guests.update_stay_details' => 'Update Stay Details & Notes',
                'guests.merge' => 'Merge Guests',
            ],
            'Front Desk Operations' => [
                'checkin.perform' => 'Perform Check-In',
                'checkout.perform' => 'Perform Check-Out',
                'room_move.perform' => 'Perform Room Move',
                'no_show.perform' => 'Mark Reservation No-Show',
            ],
            'Rooms & Housekeeping' => [
                'rooms.view' => 'View Rooms',
                'rooms.create' => 'Create Rooms',
                'rooms.update' => 'Update Rooms',
                'rooms.status_update' => 'Change Room Status',
                'housekeeping.view' => 'View Housekeeping Rack',
                'housekeeping.status_update' => 'Update Cleaning Status',
            ],
            'Finance & Folio' => [
                'folio.view' => 'View Guest Folios',
                'folio.charge' => 'Post Folio Charges',
                'payment.view' => 'View Payments',
                'payment.create' => 'Record Payments',
                'payment.verify' => 'Verify Payments',
                'payment.refund' => 'Process Refunds',
                'payment.refund_high_value' => 'Approve High-Value Refunds',
                'cash.reconcile' => 'Cash Reconciliation & Shift Closing',
            ],
            'Audit & Reports' => [
                'reports.view' => 'View Reports',
                'reports.financial' => 'View Financial Reports',
                'reports.operational' => 'View Operational Reports',
                'reports.export' => 'Export Financial Reports',
                'night_audit.view' => 'View Night Audit Runs',
                'night_audit.run' => 'Execute Night Audit',
            ],
            'Settings & Documents' => [
                'settings.view' => 'View Settings',
                'settings.update' => 'Update Settings',
                'documents.view' => 'View Registration Cards & Invoices',
                'documents.print' => 'Print Receipts & Cards',
            ],
        ];
    }
}
