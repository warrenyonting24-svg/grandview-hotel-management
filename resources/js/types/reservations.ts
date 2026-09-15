import type { Guest } from './guests';
import type { Room } from './rooms';

export type ReservationStatus =
    | 'pending'
    | 'confirmed'
    | 'checked_in'
    | 'checked_out'
    | 'cancelled';

export type Reservation = {
    id: number;
    customer_id: number | null;
    guest_id: number;
    room_id: number;
    reservation_number: string;
    check_in_date: string;
    check_out_date: string;
    adults: number;
    children: number;
    status: ReservationStatus;
    price_per_night: string | number;
    number_of_nights: number;
    total_amount: string | number;
    total_paid?: string | number;
    remaining_balance?: string | number;
    special_requests: string | null;
    notes: string | null;
    checked_in_at: string | null;
    checked_out_at: string | null;
    created_at: string;
    updated_at: string;
    guest?: Guest;
    room?: Room;
};

export type ReservationFilters = {
    search?: string;
    status?: string;
    check_in_date?: string;
};
