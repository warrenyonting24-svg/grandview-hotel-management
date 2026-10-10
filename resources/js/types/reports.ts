import type { ReservationStatus } from './reservations';

export type ReportFilters = {
    from_date: string;
    to_date: string;
    preset?: string;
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

export type PerformanceSummary = {
    available_room_nights: number;
    occupied_room_nights: number;
    vacant_room_nights: number;
    occupancy_rate: number;
    accommodation_revenue: number;
    adr: number;
    revpar: number;
    incidental_revenue: number;
    total_revenue: number;
    payments_collected: number;
    outstanding_balances: number;
};

export type DailyOccupancy = {
    date: string;
    available_rooms: number;
    occupied_rooms: number;
    vacant_rooms: number;
    occupancy_rate: number;
    accommodation_revenue: number;
    adr: number;
    revpar: number;
};

export type OccupancyReport = {
    available_room_nights: number;
    occupied_room_nights: number;
    vacant_room_nights: number;
    occupancy_rate: number;
    accommodation_revenue: number;
    adr: number;
    revpar: number;
    total_rooms: number;
    active_rooms: number;
    inactive_rooms: number;
    days_count: number;
    daily_breakdown: DailyOccupancy[];
};

export type RevenueCategoryBreakdown = {
    category: string;
    label: string;
    count: number;
    total_amount: number;
};

export type RoomTypeRevenue = {
    room_type: string;
    count: number;
    total_amount: number;
};

export type RevenueReport = {
    accommodation_revenue: number;
    incidental_revenue: number;
    total_revenue: number;
    by_category: RevenueCategoryBreakdown[];
    by_room_type: RoomTypeRevenue[];
    voided_charges_count: number;
    voided_charges_amount: number;
};

export type RoomTypePerformanceItem = {
    room_type: string;
    room_count: number;
    available_room_nights: number;
    occupied_room_nights: number;
    vacant_room_nights: number;
    occupancy_rate: number;
    accommodation_revenue: number;
    adr: number;
    revpar: number;
};

export type ArrivalsDeparturesReport = {
    arrivals_count: number;
    departures_count: number;
    no_shows_count: number;
    cancellations_count: number;
    arrivals_list: Array<{
        id: number;
        reservation_number: string;
        status: ReservationStatus;
        check_in_date: string;
        check_out_date: string;
        price_per_night: number | string;
        total_amount: number | string;
        guest?: {
            id: number;
            first_name: string;
            last_name: string;
            phone: string | null;
            email: string | null;
        } | null;
        room?: {
            id: number;
            room_number: string;
            room_type: string;
        } | null;
    }>;
    departures_list: Array<{
        id: number;
        reservation_number: string;
        status: ReservationStatus;
        check_in_date: string;
        check_out_date: string;
        total_amount: number | string;
        remaining_balance?: number;
        guest?: {
            id: number;
            first_name: string;
            last_name: string;
            phone: string | null;
            email: string | null;
        } | null;
        room?: {
            id: number;
            room_number: string;
            room_type: string;
        } | null;
    }>;
};

export type PaymentMethodTotal = {
    method: string;
    label: string;
    count: number;
    total_amount: number;
};

export type PaymentReport = {
    total_collected: number;
    payments_count: number;
    refunded_amount: number;
    voided_amount: number;
    net_payments: number;
    by_payment_method: PaymentMethodTotal[];
    outstanding_balances_total: number;
    reservations_with_balance_count: number;
};
