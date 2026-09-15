<?php

namespace App;

enum UserRole: string
{
    case SuperAdmin = 'super_admin';
    case Admin = 'admin';
    case FrontDesk = 'front_desk';
    case Customer = 'customer';

    // Legacy roles remain available as compatibility values only and must not be used for active access.
    case Owner = 'owner';
    case Manager = 'manager';
    case Receptionist = 'receptionist';
    case Accountant = 'accountant';
    case Housekeeping = 'housekeeping';
    case Maintenance = 'maintenance';

    /**
     * @return list<UserRole>
     */
    public static function activeCases(): array
    {
        return [
            self::SuperAdmin,
            self::Admin,
            self::FrontDesk,
            self::Customer,
        ];
    }
}
