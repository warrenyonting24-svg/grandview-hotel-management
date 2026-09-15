<?php

namespace App;

enum PaymentStatus: string
{
    case Paid = 'paid';
    case Refunded = 'refunded';
    case Voided = 'voided';

    public function label(): string
    {
        return match ($this) {
            self::Paid => 'Paid',
            self::Refunded => 'Refunded',
            self::Voided => 'Voided',
        };
    }
}
