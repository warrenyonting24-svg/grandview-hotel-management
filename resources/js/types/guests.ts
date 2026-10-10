export type GuestIdType =
    | 'national_id'
    | 'passport'
    | 'driver_license'
    | 'other';

export type GuestMerge = {
    id: number;
    source_guest_id: number;
    surviving_guest_id: number;
    user_id: number;
    reason: string;
    notes: string | null;
    reservations_moved_count: number;
    created_at: string;
    updated_at: string;
    source_guest?: Guest;
    surviving_guest?: Guest;
    user?: { id: number; name: string };
};

export type DuplicateMatch = {
    guest: Guest;
    matched_fields: {
        email: boolean;
        phone: boolean;
        id_number: boolean;
        name: boolean;
    };
    reasons?: string[];
    confidence: 'high' | 'medium';
};

export type Guest = {
    id: number;
    first_name: string;
    last_name: string;
    full_name?: string;
    guest_number?: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    city: string | null;
    country: string | null;
    id_type: GuestIdType | null;
    id_number: string | null;
    date_of_birth: string | null;
    notes: string | null;
    is_active: boolean;
    merged_into_guest_id?: number | null;
    merged_at?: string | null;
    merged_into?: { id: number; first_name: string; last_name: string } | null;
    merges_as_surviving?: GuestMerge[];
    reservations_count?: number;
    created_at: string;
    updated_at: string;
};
