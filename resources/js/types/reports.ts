export type ReportFilters = {
    from_date: string;
    to_date: string;
};

export type ReservationSummary = {
    total: number;
    confirmed: number;
    pending: number;
    checked_in: number;
    checked_out: number;
    cancelled: number;
};

export type RoomSummary = {
    total: number;
    total_active: number;
    available: number;
    occupied: number;
    maintenance: number;
    inactive: number;
};

export type FinancialSummary = {
    total_payments: number;
    total_amount: number;
    paid_amount: number;
    refunded_amount: number;
    voided_amount: number;
    net_revenue: number;
};
