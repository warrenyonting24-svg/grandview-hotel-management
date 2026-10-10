export type RoleItem = {
    id: number;
    name: string;
    label: string;
    users_count: number;
    permissions_count: number;
    permissions: string[];
    is_system: boolean;
    created_at?: string | null;
};

export type GroupedPermissions = Record<string, Record<string, string>>;
