<?php

namespace App\Services;

use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;

class PermissionRegistry
{
    /**
     * Curated catalog of active permissions for the Grandview Booking & Reservation System.
     *
     * @var array<string, array{group: string, label: string, description: string}>
     */
    private const CATALOG = [
        // Reservations
        'reservations.view' => [
            'group' => 'Reservations',
            'label' => 'View Reservations',
            'description' => 'Browse and view reservation bookings, stay dates, and guest records.',
        ],
        'reservations.create' => [
            'group' => 'Reservations',
            'label' => 'Create Reservations',
            'description' => 'Book new guest stays, assign rooms, and calculate booking totals.',
        ],
        'reservations.update' => [
            'group' => 'Reservations',
            'label' => 'Update Reservations',
            'description' => 'Modify booking dates, guest counts, and room assignments.',
        ],
        'reservations.confirm' => [
            'group' => 'Reservations',
            'label' => 'Confirm Reservations',
            'description' => 'Approve and confirm pending reservations.',
        ],
        'reservations.cancel' => [
            'group' => 'Reservations',
            'label' => 'Cancel Reservations',
            'description' => 'Cancel active or pending reservations.',
        ],

        // Rooms & Room Types
        'rooms.view' => [
            'group' => 'Rooms & Room Types',
            'label' => 'View Rooms & Availability',
            'description' => 'Inspect room inventory, availability calendar, and room pricing.',
        ],
        'rooms.create' => [
            'group' => 'Rooms & Room Types',
            'label' => 'Create Rooms',
            'description' => 'Add new rooms to the hotel inventory.',
        ],
        'rooms.update' => [
            'group' => 'Rooms & Room Types',
            'label' => 'Update Rooms',
            'description' => 'Edit room details, pricing, capacity, and maintenance status.',
        ],
        'room_types.view' => [
            'group' => 'Rooms & Room Types',
            'label' => 'View Room Types',
            'description' => 'Browse room categories, descriptions, amenities, and galleries.',
        ],
        'room_types.manage' => [
            'group' => 'Rooms & Room Types',
            'label' => 'Manage Room Types',
            'description' => 'Create and update room types, amenities, and room photography.',
        ],

        // Customers
        'customers.view' => [
            'group' => 'Customer Management',
            'label' => 'View Customers',
            'description' => 'Search and view customer profiles and booking histories.',
        ],
        'customers.create' => [
            'group' => 'Customer Management',
            'label' => 'Create Customers',
            'description' => 'Register new customer profiles in the system.',
        ],
        'customers.update' => [
            'group' => 'Customer Management',
            'label' => 'Update Customers',
            'description' => 'Edit customer contact details and profile information.',
        ],
        'customers.disable' => [
            'group' => 'Customer Management',
            'label' => 'Enable / Disable Customers',
            'description' => 'Activate or deactivate customer accounts.',
        ],

        // Payments & Verification
        'payment.view' => [
            'group' => 'Payments & Verification',
            'label' => 'View Payments',
            'description' => 'View payment records, payment status, and uploaded proofs.',
        ],
        'payment.create' => [
            'group' => 'Payments & Verification',
            'label' => 'Record Payments',
            'description' => 'Record payments against reservations.',
        ],
        'payment.verify' => [
            'group' => 'Payments & Verification',
            'label' => 'Verify Payments',
            'description' => 'Approve or reject pending customer payment submissions.',
        ],
        'payment.refund' => [
            'group' => 'Payments & Verification',
            'label' => 'Refund Payments',
            'description' => 'Issue refunds for verified payments on cancelled or adjusted bookings.',
        ],

        // Reports & Activity
        'reports.view' => [
            'group' => 'Reports & Activity',
            'label' => 'View Booking Reports',
            'description' => 'Access reservation volume, occupancy, and cancellation reports.',
        ],
        'reports.financial' => [
            'group' => 'Reports & Activity',
            'label' => 'View Revenue Reports',
            'description' => 'Access booking revenue, collected payments, and room-type revenue reports.',
        ],
        'reports.export' => [
            'group' => 'Reports & Activity',
            'label' => 'Export Reports',
            'description' => 'Download booking and revenue reports as CSV or Excel files.',
        ],
        'activity.view' => [
            'group' => 'Reports & Activity',
            'label' => 'View Activity Logs',
            'description' => 'Inspect the audit log of reservations, payments, and administrative actions.',
        ],

        // Administration
        'staff.view' => [
            'group' => 'Administration',
            'label' => 'View Staff',
            'description' => 'View staff accounts and their assigned roles.',
        ],
        'staff.create' => [
            'group' => 'Administration',
            'label' => 'Create Staff',
            'description' => 'Create new staff accounts.',
        ],
        'staff.update' => [
            'group' => 'Administration',
            'label' => 'Update Staff',
            'description' => 'Edit staff accounts and role assignments.',
        ],
        'staff.delete' => [
            'group' => 'Administration',
            'label' => 'Delete Staff',
            'description' => 'Remove staff accounts.',
        ],
        'staff.disable' => [
            'group' => 'Administration',
            'label' => 'Disable / Enable Staff',
            'description' => 'Activate or deactivate staff accounts.',
        ],
        'permissions.manage' => [
            'group' => 'Administration',
            'label' => 'Manage Permissions',
            'description' => 'Configure permissions assigned to the Reservation Staff role.',
        ],
        'settings.view' => [
            'group' => 'Administration',
            'label' => 'View System Settings',
            'description' => 'View hotel profile, booking rules, and payment instructions.',
        ],
        'settings.update' => [
            'group' => 'Administration',
            'label' => 'Update System Settings',
            'description' => 'Modify hotel profile, booking rules, and payment instructions.',
        ],
    ];

    /**
     * @return list<string>
     */
    public static function allPermissionNames(): array
    {
        return array_keys(self::CATALOG);
    }

    /**
     * Return all database permissions grouped by module for UI matrices.
     *
     * @return array<string, array<string, string>>
     */
    public function getGroupedPermissions(): array
    {
        $dbPermissions = Permission::query()
            ->where('guard_name', 'web')
            ->pluck('name')
            ->all();

        $grouped = [];

        foreach (self::CATALOG as $name => $meta) {
            if (in_array($name, $dbPermissions, true)) {
                $grouped[$meta['group']][$name] = $meta['label'];
            }
        }

        foreach ($dbPermissions as $name) {
            if (! array_key_exists($name, self::CATALOG)) {
                $grouped['Other'][$name] = Str::headline(str_replace(['.', '_', '-'], ' ', $name));
            }
        }

        return $grouped;
    }

    /**
     * @return array<string, string>
     */
    public function getPermissionDescriptions(): array
    {
        $descriptions = [];

        foreach (self::CATALOG as $name => $meta) {
            $descriptions[$name] = $meta['description'];
        }

        return $descriptions;
    }

    public function getTotalPermissionsCount(): int
    {
        return Permission::query()->where('guard_name', 'web')->count();
    }
}
