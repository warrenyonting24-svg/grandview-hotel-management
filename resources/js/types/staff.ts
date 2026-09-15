export type StaffRole = 'super_admin' | 'admin' | 'customer';

export type StaffUser = {
    id: number;
    name: string;
    email: string;
    role: StaffRole;
    is_active: boolean;
    created_at: string | null;
};

export type RoleOption = {
    value: StaffRole;
    label: string;
};
