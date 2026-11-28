<?php

namespace App;

enum UserRole: string
{
    case Administrator = 'administrator';
    case ReservationStaff = 'reservation_staff';
    case Customer = 'customer';

    public function label(): string
    {
        return match ($this) {
            self::Administrator => 'Administrator',
            self::ReservationStaff => 'Reservation Staff',
            self::Customer => 'Customer',
        };
    }

    /**
     * @return list<UserRole>
     */
    public static function activeCases(): array
    {
        return [
            self::Administrator,
            self::ReservationStaff,
            self::Customer,
        ];
    }

    /**
     * @return list<UserRole>
     */
    public static function staffCases(): array
    {
        return [
            self::Administrator,
            self::ReservationStaff,
        ];
    }

    public function isStaff(): bool
    {
        return in_array($this, self::staffCases(), true);
    }
}
