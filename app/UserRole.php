<?php

namespace App;

enum UserRole: string
{
    case SuperAdmin = 'super_admin';
    case Manager = 'manager';
    case FrontDesk = 'front_desk';
    case Housekeeping = 'housekeeping';
    case Finance = 'finance';
    case Customer = 'customer';
    case Admin = 'admin';

    // Legacy roles remain available as compatibility values only
    case Owner = 'owner';
    case Receptionist = 'receptionist';
    case Accountant = 'accountant';
    case Maintenance = 'maintenance';

    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Super Admin',
            self::Manager => 'Manager',
            self::FrontDesk => 'Front Desk',
            self::Housekeeping => 'Housekeeping',
            self::Finance => 'Finance',
            self::Customer => 'Customer',
            self::Admin => 'Admin',
            self::Owner => 'Owner',
            self::Receptionist => 'Receptionist',
            self::Accountant => 'Accountant',
            self::Maintenance => 'Maintenance',
        };
    }

    /**
     * @return list<UserRole>
     */
    public static function activeCases(): array
    {
        return [
            self::SuperAdmin,
            self::Manager,
            self::FrontDesk,
            self::Housekeeping,
            self::Finance,
            self::Customer,
            self::Admin,
        ];
    }

    /**
     * @return list<UserRole>
     */
    public static function staffCases(): array
    {
        return [
            self::SuperAdmin,
            self::Manager,
            self::FrontDesk,
            self::Housekeeping,
            self::Finance,
            self::Admin,
        ];
    }

    public function isStaff(): bool
    {
        return in_array($this, self::staffCases(), true);
    }

    /**
     * @return list<string>
     */
    public function permissions(): array
    {
        return match ($this) {
            self::SuperAdmin => [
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
                'checkin.perform',
                'checkout.perform',
                'room_move.perform',
                'no_show.perform',
                'rooms.view',
                'rooms.create',
                'rooms.update',
                'rooms.status_update',
                'housekeeping.view',
                'housekeeping.status_update',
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
                'staff.view',
                'staff.create',
                'staff.update',
                'staff.delete',
                'staff.disable',
                'users.view',
                'users.create',
                'users.edit',
                'users.delete',
                'roles.view',
                'roles.create',
                'roles.update',
                'roles.delete',
                'permissions.view',
                'permissions.assign',
                'settings.view',
                'settings.update',
                'documents.view',
                'documents.print',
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
            ],
            self::Manager => [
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
                'view dashboard',
                'manage reservations',
                'manage guests',
                'manage check-ins',
                'manage check-outs',
                'manage payments',
                'view reports',
            ],
            self::FrontDesk => [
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
                'view dashboard',
                'manage reservations',
                'manage check-ins',
                'manage check-outs',
                'manage payments',
            ],
            self::Housekeeping => [
                'rooms.view',
                'housekeeping.view',
                'housekeeping.status_update',
                'view dashboard',
            ],
            self::Finance => [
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
                'view dashboard',
                'manage payments',
                'view reports',
            ],
            self::Customer => [
                'documents.view',
                'documents.print',
                'view dashboard',
            ],
            self::Admin => [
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
            default => [],
        };
    }

    public function hasPermission(string $permission): bool
    {
        if ($this === self::SuperAdmin) {
            return true;
        }

        return in_array($permission, $this->permissions(), true);
    }
}
