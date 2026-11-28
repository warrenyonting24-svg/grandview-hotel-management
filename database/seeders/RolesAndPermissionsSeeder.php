<?php

namespace Database\Seeders;

use App\Models\User;
use App\Services\PermissionRegistry;
use App\UserRole;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesAndPermissionsSeeder extends Seeder
{
    /**
     * Default permissions for each of the three active roles.
     *
     * @var array<string, list<string>>
     */
    private const ROLE_PERMISSIONS = [
        'administrator' => [], // Populated dynamically with all catalog permissions
        'reservation_staff' => [
            'reservations.view',
            'reservations.create',
            'reservations.update',
            'reservations.confirm',
            'reservations.cancel',
            'rooms.view',
            'room_types.view',
            'customers.view',
            'customers.create',
            'customers.update',
            'payment.view',
            'payment.create',
            'payment.verify',
            'reports.view',
        ],
        'customer' => [],
    ];

    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $allPermissions = PermissionRegistry::allPermissionNames();

        // 1. Create active permissions and remove obsolete ones
        foreach ($allPermissions as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }

        Permission::query()
            ->where('guard_name', 'web')
            ->whereNotIn('name', $allPermissions)
            ->delete();

        // 2. Create the 3 active roles and sync permissions
        $rolePermissions = self::ROLE_PERMISSIONS;
        $rolePermissions['administrator'] = $allPermissions;

        foreach ($rolePermissions as $roleName => $permissions) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);
            $role->syncPermissions($permissions);
        }

        // 3. Delete all obsolete Spatie roles
        Role::query()
            ->where('guard_name', 'web')
            ->whereNotIn('name', array_keys($rolePermissions))
            ->delete();

        // 4. Remove orphaned role/permission pivot rows for deleted users, then sync
        $existingUserIds = User::query()->pluck('id')->all();
        DB::table('model_has_roles')
            ->where('model_type', User::class)
            ->whereNotIn('model_id', $existingUserIds)
            ->delete();
        DB::table('model_has_permissions')
            ->where('model_type', User::class)
            ->whereNotIn('model_id', $existingUserIds)
            ->delete();

        $validRoleNames = array_keys($rolePermissions);
        User::query()->each(function (User $user) use ($validRoleNames): void {
            $roleName = $user->role instanceof UserRole
                ? $user->role->value
                : (string) $user->role;

            if (in_array($roleName, $validRoleNames, true)) {
                $user->syncRoles([$roleName]);
            }
        });

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
    }
}
