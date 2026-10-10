<?php

namespace Database\Seeders;

use App\Models\User;
use App\UserRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesAndPermissionsSeeder extends Seeder
{
    /**
     * All system permissions grouped by domain.
     *
     * @var list<string>
     */
    private const PERMISSIONS = [
        // Reservations
        'reservations.view',
        'reservations.create',
        'reservations.update',
        'reservations.cancel',
        'reservations.confirm',

        // Guests
        'guests.view',
        'guests.create',
        'guests.update',
        'guests.update_stay_details',
        'guests.merge',

        // Front Desk
        'checkin.perform',
        'checkout.perform',
        'room_move.perform',
        'no_show.perform',

        // Rooms
        'rooms.view',
        'rooms.create',
        'rooms.update',
        'rooms.status_update',

        // Housekeeping
        'housekeeping.view',
        'housekeeping.status_update',

        // Folio / Finance
        'folio.view',
        'folio.charge',
        'payment.view',
        'payment.create',
        'payment.verify',
        'payment.refund',
        'payment.refund_high_value',
        'cash.reconcile',

        // Reports
        'reports.view',
        'reports.financial',
        'reports.operational',
        'reports.export',

        // Night Audit
        'night_audit.view',
        'night_audit.run',

        // Staff & Users
        'staff.view',
        'staff.create',
        'staff.update',
        'staff.delete',
        'staff.disable',
        'users.view',
        'users.create',
        'users.edit',
        'users.delete',

        // Roles & Permissions
        'roles.view',
        'roles.create',
        'roles.update',
        'roles.delete',
        'permissions.view',
        'permissions.assign',

        // Settings
        'settings.view',
        'settings.update',

        // Documents
        'documents.view',
        'documents.print',

        // Legacy compatibility permissions
        'view dashboard',
        'manage rooms',
        'manage reservations',
        'manage guests',
        'manage check-ins',
        'manage check-outs',
        'manage payments',
        'view reports',
        'manage staff',
        'manage settings',
    ];

    /**
     * Role to permissions mapping for baseline roles.
     *
     * @var array<string, list<string>>
     */
    private const ROLE_PERMISSIONS = [
        'super_admin' => self::PERMISSIONS,

        'manager' => [
            'reservations.view',
            'reservations.create',
            'reservations.update',
            'reservations.cancel',
            'reservations.confirm',
            'guests.view',
            'guests.create',
            'guests.update',
            'guests.update_stay_details',
            'guests.merge',
            'rooms.view',
            'rooms.update',
            'housekeeping.view',
            'housekeeping.status_update',
            'checkin.perform',
            'checkout.perform',
            'room_move.perform',
            'no_show.perform',
            'folio.view',
            'folio.charge',
            'payment.view',
            'payment.create',
            'payment.verify',
            'payment.refund',
            'payment.refund_high_value',
            'cash.reconcile',
            'reports.view',
            'reports.financial',
            'reports.operational',
            'reports.export',
            'night_audit.view',
            'night_audit.run',
            'documents.view',
            'documents.print',
            'staff.view',
            'users.view',
            'roles.view',
            // Legacy compatibility
            'view dashboard',
            'manage reservations',
            'manage guests',
            'manage check-ins',
            'manage check-outs',
            'manage payments',
            'view reports',
        ],

        'front_desk' => [
            'reservations.view',
            'reservations.create',
            'reservations.update',
            'reservations.cancel',
            'reservations.confirm',
            'guests.view',
            'guests.create',
            'guests.update_stay_details',
            'checkin.perform',
            'checkout.perform',
            'room_move.perform',
            'no_show.perform',
            'rooms.view',
            'folio.view',
            'folio.charge',
            'payment.view',
            'payment.create',
            'payment.verify',
            'documents.view',
            'documents.print',
            // Legacy compatibility
            'view dashboard',
            'manage reservations',
            'manage check-ins',
            'manage check-outs',
            'manage payments',
        ],

        'housekeeping' => [
            'rooms.view',
            'housekeeping.view',
            'housekeeping.status_update',
            // Legacy compatibility
            'view dashboard',
        ],

        'finance' => [
            'reservations.view',
            'guests.view',
            'folio.view',
            'folio.charge',
            'payment.view',
            'payment.create',
            'payment.verify',
            'payment.refund',
            'cash.reconcile',
            'reports.view',
            'reports.financial',
            'reports.export',
            'documents.view',
            'documents.print',
            // Legacy compatibility
            'view dashboard',
            'manage payments',
            'view reports',
        ],

        'customer' => [
            'documents.view',
            'documents.print',
            // Legacy compatibility
            'view dashboard',
        ],

        'admin' => [
            'reservations.view',
            'reservations.create',
            'reservations.update',
            'reservations.cancel',
            'reservations.confirm',
            'guests.view',
            'guests.create',
            'guests.update',
            'guests.update_stay_details',
            'guests.merge',
            'rooms.view',
            'rooms.create',
            'rooms.update',
            'rooms.status_update',
            'housekeeping.view',
            'housekeeping.status_update',
            'checkin.perform',
            'checkout.perform',
            'room_move.perform',
            'no_show.perform',
            'folio.view',
            'folio.charge',
            'payment.view',
            'payment.create',
            'payment.verify',
            'payment.refund',
            'payment.refund_high_value',
            'cash.reconcile',
            'reports.view',
            'reports.financial',
            'reports.operational',
            'reports.export',
            'night_audit.view',
            'documents.view',
            'documents.print',
            'settings.view',
            // Legacy compatibility
            'view dashboard',
            'manage rooms',
            'manage reservations',
            'manage guests',
            'manage check-ins',
            'manage check-outs',
            'manage payments',
            'view reports',
            'manage settings',
        ],
    ];

    /**
     * Map from UserRole enum value to Spatie role name.
     *
     * @var array<string, string>
     */
    private const ROLE_MAP = [
        'super_admin' => 'super_admin',
        'manager' => 'manager',
        'front_desk' => 'front_desk',
        'housekeeping' => 'housekeeping',
        'finance' => 'finance',
        'customer' => 'customer',
        'admin' => 'admin',
        // Legacy mappings
        'reservations' => 'front_desk',
        'owner' => 'super_admin',
        'receptionist' => 'front_desk',
        'accountant' => 'finance',
        'maintenance' => 'housekeeping',
    ];

    public function run(): void
    {
        // Reset cached roles/permissions so fresh state is used.
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        // Delete obsolete Reservations Spatie role if it exists
        Role::query()->where('name', 'reservations')->where('guard_name', 'web')->delete();

        $this->createPermissions();
        $this->createRolesWithPermissions();
        $this->syncExistingUsers();
    }

    /**
     * Create all permissions if they do not already exist.
     */
    private function createPermissions(): void
    {
        foreach (self::PERMISSIONS as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }
    }

    /**
     * Create Spatie roles and sync their permissions.
     */
    private function createRolesWithPermissions(): void
    {
        foreach (self::ROLE_PERMISSIONS as $roleName => $permissions) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);
            $role->syncPermissions($permissions);
        }
    }

    /**
     * Assign the matching Spatie role to every existing User based on their
     * role column value. Safe to re-run — existing assignments are
     * replaced with the correct role rather than duplicated.
     */
    private function syncExistingUsers(): void
    {
        User::query()->each(function (User $user): void {
            $roleValue = $user->role instanceof UserRole
                ? $user->role->value
                : (string) $user->role;

            $spatieRoleName = self::ROLE_MAP[$roleValue] ?? null;

            if ($spatieRoleName === null) {
                return;
            }

            $user->syncRoles([$spatieRoleName]);
        });
    }
}
