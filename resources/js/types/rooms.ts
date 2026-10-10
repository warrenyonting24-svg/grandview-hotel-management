export type RoomType = 'single' | 'double' | 'twin' | 'deluxe' | 'suite';

export type RoomStatus =
    | 'available'
    | 'occupied'
    | 'reserved'
    | 'cleaning'
    | 'maintenance';

export type Room = {
    id: number;
    room_number: string;
    room_type: RoomType;
    floor: number;
    capacity: number;
    price_per_night: string;
    status: RoomStatus;
    description: string | null;
    image_path?: string | null;
    image_url: string | null;
    is_active: boolean;
    is_available_for_dates?: boolean;
    current_reservation?: import('./reservations').Reservation | null;
    upcoming_reservation?: import('./reservations').Reservation | null;
    created_at: string;
    updated_at: string;
};
