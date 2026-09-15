import type { Reservation } from './reservations';

export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'other';
export type PaymentStatus = 'paid' | 'refunded' | 'voided';

export type Payment = {
    id: number;
    reservation_id: number;
    payment_number: string;
    amount: string | number;
    payment_method: PaymentMethod;
    payment_date: string;
    status: PaymentStatus;
    reference_number: string | null;
    notes: string | null;
    created_at: string;
    updated_at: string;
    reservation?: Reservation;
};

export type PaymentFilters = {
    search?: string;
    payment_method?: string;
    status?: string;
    payment_date?: string;
};
