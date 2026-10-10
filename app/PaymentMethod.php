<?php

namespace App;

enum PaymentMethod: string
{
    case Cash = 'cash';
    case Card = 'card';
    case BankTransfer = 'bank_transfer';
    case GCash = 'gcash';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Cash => 'Cash',
            self::Card => 'Credit / Debit Card',
            self::BankTransfer => 'Bank Transfer',
            self::GCash => 'GCash / E-Wallet',
            self::Other => 'Other',
        };
    }
}
