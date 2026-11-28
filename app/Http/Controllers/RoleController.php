<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Services\PermissionRegistry;
use App\Services\SensitiveActionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RoleController extends Controller
{
    public function __construct(
        protected PermissionRegistry $permissionRegistry,
        protected SensitiveActionService $sensitiveActionService,
    ) {}

    /**
     * Display the three system roles and their assigned permissions.
     */
    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('permissions.manage'), 403);

        $roles = Role::query()
            ->withCount(['users', 'permissions'])
            ->with('permissions')
            ->orderByRaw("CASE name
                WHEN 'administrator' THEN 1
                WHEN 'reservation_staff' THEN 2
                WHEN 'customer' THEN 3
                ELSE 4 END")
            ->get()
            ->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'label' => $this->formatRoleLabel($role->name),
                'users_count' => $role->users_count,
                'permissions_count' => $role->permissions_count,
                'permissions' => $role->permissions->pluck('name')->all(),
                'is_system' => true,
                'is_protected' => $role->name !== 'reservation_staff',
                'created_at' => $role->created_at?->toIso8601String(),
            ]);

        return Inertia::render('roles/index', [
            'roles' => $roles,
            'groupedPermissions' => $this->permissionRegistry->getGroupedPermissions(),
            'permissionDescriptions' => $this->permissionRegistry->getPermissionDescriptions(),
            'totalPermissionsCount' => $this->permissionRegistry->getTotalPermissionsCount(),
            'canCreate' => false,
            'canUpdate' => $request->user()->can('permissions.manage'),
            'canDelete' => false,
        ]);
    }

    /**
     * Show the permission editor for Reservation Staff.
     */
    public function edit(Request $request, Role $role): Response
    {
        abort_unless($request->user()->can('permissions.manage'), 403);

        abort_if(
            $role->name !== 'reservation_staff',
            403,
            'Only the Reservation Staff role permissions can be customized.',
        );

        $role->load('permissions');

        return Inertia::render('roles/edit', [
            'role' => [
                'id' => $role->id,
                'name' => $role->name,
                'label' => $this->formatRoleLabel($role->name),
                'is_system' => true,
                'is_protected' => false,
            ],
            'assignedPermissions' => $role->permissions->pluck('name')->all(),
            'groupedPermissions' => $this->permissionRegistry->getGroupedPermissions(),
            'permissionDescriptions' => $this->permissionRegistry->getPermissionDescriptions(),
            'totalPermissionsCount' => $this->permissionRegistry->getTotalPermissionsCount(),
            'canDelete' => false,
        ]);
    }

    /**
     * Update Reservation Staff permissions.
     */
    public function update(Request $request, Role $role): RedirectResponse
    {
        abort_unless($request->user()->can('permissions.manage'), 403);

        abort_if(
            $role->name !== 'reservation_staff',
            403,
            'Only the Reservation Staff role permissions can be customized.',
        );

        $actor = $request->user();

        $this->sensitiveActionService->verifySensitiveAction(
            $actor,
            $request,
            "Configure role '{$role->name}' permissions",
            ['role_id' => $role->id, 'role_name' => $role->name]
        );

        $validated = $request->validate([
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ]);

        $oldPermissions = $role->permissions()->pluck('name')->all();

        DB::transaction(function () use ($role, $validated, $actor, $oldPermissions) {
            $role->syncPermissions($validated['permissions'] ?? []);

            app()[PermissionRegistrar::class]->forgetCachedPermissions();

            AuditLog::record([
                'user_id' => $actor->id,
                'action' => 'role.updated',
                'auditable' => $role,
                'description' => "Role '{$role->name}' permissions updated by {$actor->name}",
                'old_values' => ['permissions' => $oldPermissions],
                'new_values' => ['permissions' => $validated['permissions'] ?? []],
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Reservation Staff permissions updated successfully.'),
        ]);

        return to_route('roles.index');
    }

    private function formatRoleLabel(string $name): string
    {
        return match ($name) {
            'administrator' => 'Administrator',
            'reservation_staff' => 'Reservation Staff',
            'customer' => 'Customer',
            default => ucwords(str_replace(['_', '-'], ' ', $name)),
        };
    }
}
