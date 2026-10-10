import type { Reservation } from './reservations';

export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'gcash' | 'other';
export type PaymentStatus = 'paid' | 'pending' | 'rejected' | 'refunded' | 'voided';

export type PaymentMethodOption = {
    value: PaymentMethod;
    label: string;
};

export type PaymentStatusOption = {
    value: PaymentStatus;
    label: string;
};

export type PaymentFinancialSummary = {
    collected: { amount: number; count: number };
    today: { amount: number; count: number; date: string };
    outstanding: { amount: number; count: number };
    pending: { amount: number; count: number };
    refunded: { amount: number; count: number };
};

export type PaymentListItem = {
    id: number;
    payment_number: string;
    amount: string;
    payment_method: PaymentMethod;
    payment_method_label: string;
    payment_date: string | null;
    created_at: string | null;
    status: PaymentStatus;
    reference_number: string | null;
    has_proof: boolean;
    guest: {
        id: number;
        name: string;
        email?: string | null;
    } | null;
    reservation: {
        id: number;
        reservation_number: string;
        room_number?: string | null;
    } | null;
    recorded_by: {
        id: number;
        name: string;
    } | null;
};

export type PaymentVerification = {
    id: number;
    payment_id: number;
    reservation_id: number;
    status: 'pending' | 'verified' | 'rejected';
    verified_by_user_id: number | null;
    verified_at: string | null;
    rejection_reason: string | null;
    notes: string | null;
    created_at: string;
    updated_at: string;
    payment?: Payment;
    reservation?: Reservation;
    verified_by?: {
        id: number;
        name: string;
        email: string;
        role?: string;
    };
    audit_logs?: Array<{
        id: number;
        action: string;
        description: string | null;
        created_at: string;
        user?: {
            id: number;
            name: string;
        };
    }>;
};

export type Payment = {
    id: number;
    reservation_id: number;
    payment_number: string;
    amount: string | number;
    payment_method: PaymentMethod;
    payment_date: string;
    status: PaymentStatus;
    reference_number: string | null;
    transaction_reference?: string | null;
    paid_at?: string | null;
    notes: string | null;
    created_at: string;
    updated_at: string;
    has_proof?: boolean;
    reversed_at?: string | null;
    reversal_reason?: string | null;
    reservation?: Reservation;
    verification?: PaymentVerification;
    recorded_by?: {
        id: number;
        name: string;
    } | null;
    reversed_by?: {
        id: number;
        name: string;
    } | null;
};

export type PaymentDetail = {
    id: number;
    payment_number: string;
    amount: string | number;
    payment_method: PaymentMethod;
    payment_method_label: string;
    payment_date: string | null;
    created_at: string | null;
    status: PaymentStatus;
    reference_number: string | null;
    notes: string | null;
    has_proof: boolean;
    reversed_at: string | null;
    reversed_by: string | null;
    reversal_reason: string | null;
    refund_reference: string | null;
    recorded_by: {
        id: number;
        name: string;
    } | null;
    verification: {
        id: number;
        status: string;
        verified_by: string | null;
        verified_at: string | null;
        rejection_reason: string | null;
        notes: string | null;
    } | null;
    reservation: {
        id: number;
        reservation_number: string;
        status: string;
        check_in_date: string | null;
        check_out_date: string | null;
        nights: number;
        room: {
            room_number: string;
            room_type: string;
        } | null;
        guest: {
            id: number;
            first_name: string;
            last_name: string;
            email: string | null;
            phone: string | null;
        } | null;
    } | null;
};

export type PaymentAuditTrailItem = {
    id: number;
    action: string;
    description: string | null;
    user: string | null;
    created_at: string | null;
};

export type PaymentReservationHistoryItem = {
    id: number;
    payment_number: string;
    amount: string;
    payment_method_label: string;
    payment_date: string | null;
    status: PaymentStatus;
    recorded_by: string | null;
    is_current: boolean;
};

export type PaymentFilters = {
    search?: string;
    payment_method?: string;
    status?: string;
    payment_date?: string;
    date_from?: string;
    date_to?: string;
    amount_min?: string | number;
    amount_max?: string | number;
    per_page?: number;
};
