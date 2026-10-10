<?php

namespace App;

enum FolioChargeCategory: string
{
    case Room = 'room';
    case ExtraBed = 'extra_bed';
    case Breakfast = 'breakfast';
    case Minibar = 'minibar';
    case Laundry = 'laundry';
    case Restaurant = 'restaurant';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Room => 'Room Accommodation',
            self::ExtraBed => 'Extra Bed',
            self::Breakfast => 'Breakfast',
            self::Minibar => 'Minibar',
            self::Laundry => 'Laundry',
            self::Restaurant => 'Restaurant',
            self::Other => 'Other Charge',
        };
    }
}
