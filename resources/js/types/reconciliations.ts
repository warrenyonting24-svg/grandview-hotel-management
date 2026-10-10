export interface CashReconciliationItem {
    id: number;
    reference_number: string;
    reconciliation_date: string;
    shift: 'morning' | 'afternoon' | 'night' | 'daily';
    opening_cash_amount: string;
    expected_cash_amount: string;
    actual_cash_amount: string;
    expected_card_amount: string;
    actual_card_amount: string;
    expected_bank_amount: string;
    actual_bank_amount: string;
    difference_amount: string;
    status:
        | 'draft'
        | 'pending_review'
        | 'reconciled'
        | 'discrepancy'
        | 'balanced'
        | 'overage'
        | 'shortage'
        | 'reviewed'
        | 'closed';
    discrepancy_reason: string | null;
    notes: string | null;
    closed_at: string | null;
    submitted_at: string | null;
    reviewed_at: string | null;
    approved_at: string | null;
    recorded_by: {
        id: number;
        name: string;
        email?: string;
        role?: string;
    } | null;
    verified_by: {
        id: number;
        name: string;
        email?: string;
        role?: string;
    } | null;
    approved_by?: {
        id: number;
        name: string;
        email?: string;
        role?: string;
    } | null;
}

export interface CashReconciliationFilters {
    start_date?: string;
    end_date?: string;
    status?: string;
    shift?: string;
    search?: string;
}

export interface CashReconciliationMetrics {
    expected_cash: number;
    actual_cash_counted: number;
    cash_variance: number;
    pending_reconciliations: number;
    completed_reconciliations: number;
    total_records: number;
    balanced_count: number;
    discrepancy_count: number;
    net_variance: number;
}

export interface ReconciliationTransactionItem {
    id: number;
    payment_number: string;
    amount: string;
    payment_method: string;
    payment_method_label: string;
    payment_date: string;
    reservation_number: string;
    guest_name: string;
    room_number: string;
    recorded_by: string;
    is_reconciled: boolean;
}

export interface PeriodCollectionsSummary {
    date: string;
    shift: string;
    cash_amount: number;
    cash_count: number;
    card_amount: number;
    card_count: number;
    bank_amount: number;
    bank_count: number;
    total_amount: number;
    total_count: number;
    transactions: ReconciliationTransactionItem[];
    existing_reconciliation?: CashReconciliationItem | null;
}

export interface TodayCashSummary {
    date: string;
    expected_cash: number;
    transactions_count: number;
}
