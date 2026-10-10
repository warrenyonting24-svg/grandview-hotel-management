import type { Guest } from './guests';
import type { Room } from './rooms';
import type { Payment } from './payments';

export type ReservationStatus =
    | 'pending'
    | 'confirmed'
    | 'checked_in'
    | 'checked_out'
    | 'cancelled'
    | 'no_show';

export type FolioChargeCategory =
    | 'room'
    | 'extra_bed'
    | 'breakfast'
    | 'minibar'
    | 'laundry'
    | 'restaurant'
    | 'other';

export type FolioChargeStatus = 'active' | 'voided';

export type FolioCharge = {
    id: number;
    reservation_id: number;
    charge_category: FolioChargeCategory;
    description: string;
    quantity: number;
    unit_price: string | number;
    total_amount: string | number;
    charge_date: string;
    created_by_user_id: number | null;
    notes: string | null;
    status: FolioChargeStatus;
    created_at: string;
    updated_at: string;
    creator?: {
        id: number;
        name: string;
        email: string;
    } | null;
};

export type RoomMove = {
    id: number;
    reservation_id: number;
    from_room_id: number;
    to_room_id: number;
    user_id: number | null;
    reason: string;
    notes: string | null;
    moved_at: string;
    created_at: string;
    updated_at: string;
    from_room?: Room;
    to_room?: Room;
    user?: {
        id: number;
        name: string;
        email?: string;
    } | null;
};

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
    total_charges?: string | number;
    room_charges?: string | number;
    additional_charges?: string | number;
    remaining_balance?: string | number;
    payment_status?: string;
    special_requests: string | null;
    notes: string | null;
    checked_in_at: string | null;
    checked_out_at: string | null;
    no_show_at?: string | null;
    no_show_by_user_id?: number | null;
    no_show_by?: {
        id: number;
        name: string;
        email?: string;
    } | null;
    created_at: string;
    updated_at: string;
    guest?: Guest;
    customer?: {
        id: number;
        name: string;
        email: string;
    } | null;
    room?: Room;
    charges?: FolioCharge[];
    payments?: Payment[];
    room_moves?: RoomMove[];
    booking_reference?: string;
};

export type ReservationFilters = {
    search?: string;
    status?: string;
    check_in_date?: string;
};
