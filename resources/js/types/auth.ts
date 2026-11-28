export type User = {
    id: number;
    name: string;
    role: UserRole;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type UserRole =
    | 'administrator'
    | 'reservation_staff'
    | 'customer';

export type Auth = {
    user: User;
    permissions?: string[];
};

