export type GuestIdType =
    | 'national_id'
    | 'passport'
    | 'driver_license'
    | 'other';

export type Guest = {
    id: number;
    first_name: string;
    last_name: string;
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
    created_at: string;
    updated_at: string;
};
