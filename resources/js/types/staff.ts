export type StaffRole =
    | 'super_admin'
    | 'admin'
    | 'manager'
    | 'front_desk'
    | 'housekeeping'
    | 'finance'
    | 'customer';

export type StaffUser = {
    id: number;
    name: string;
    email: string;
    role: StaffRole;
    is_active: boolean;
    avatar?: string | null;
    email_verified_at?: string | null;
    roles?: string[];
    direct_permissions?: string[];
    all_permissions?: string[];
    created_at: string | null;
    updated_at?: string | null;
};

export type RoleOption = {
    value: StaffRole;
    label: string;
};
