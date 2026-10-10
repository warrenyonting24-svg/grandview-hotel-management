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
    | 'super_admin'
    | 'admin'
    | 'manager'
    | 'front_desk'
    | 'housekeeping'
    | 'finance'
    | 'customer';


export type Auth = {
    user: User;
};

