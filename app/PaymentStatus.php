<?php

namespace App;

enum PaymentStatus: string
{
    case Paid = 'paid';
    case Pending = 'pending';
    case Rejected = 'rejected';
    case Refunded = 'refunded';
    case Voided = 'voided';

    public function label(): string
    {
        return match ($this) {
            self::Paid => 'Paid',
            self::Pending => 'Pending',
            self::Rejected => 'Rejected',
            self::Refunded => 'Refunded',
            self::Voided => 'Voided',
        };
    }
}
