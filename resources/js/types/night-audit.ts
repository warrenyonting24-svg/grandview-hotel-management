export type NightAuditStatus = 'pending' | 'completed' | 'failed';

export type NightAudit = {
    id: number;
    audit_date: string;
    status: NightAuditStatus;
    run_by_user_id: number | null;
    run_by?: {
        id: number;
        name: string;
    } | null;

    // Operational snapshot
    arrivals_total: number;
    arrivals_checked_in: number;
    arrivals_no_show: number;
    departures_total: number;
    departures_checked_out: number;
    departures_pending: number;
    in_house_total: number;
    overstays_count: number;
    rooms_occupied: number;
    rooms_available: number;
    rooms_cleaning: number;
    rooms_maintenance: number;

    // Financial snapshot
    accommodation_revenue: string | number;
    incidental_revenue: string | number;
    total_revenue: string | number;
    payments_collected: string | number;
    outstanding_balances: string | number;

    notes: string | null;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
};

export type NightAuditSummary = Pick<
    NightAudit,
    'id' | 'audit_date' | 'status' | 'completed_at'
>;
