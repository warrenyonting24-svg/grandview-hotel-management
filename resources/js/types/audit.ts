export type FormattedChange = {
    field: string;
    label: string;
    old: string;
    new: string;
    type: 'standard' | 'permissions';
    added?: string[];
    removed?: string[];
};

export type FormattedMetadata = {
    field: string;
    label: string;
    value: string;
};

export type AffectedRecord = {
    label: string;
    type: string;
    reference: string | null;
};

export type AuditLog = {
    id: number;
    user_id: number | null;
    action: string;
    auditable_type: string | null;
    auditable_id: number | null;
    description: string | null;
    old_values: Record<string, unknown> | null;
    new_values: Record<string, unknown> | null;
    metadata: Record<string, unknown> | null;
    ip_address: string | null;
    user_agent: string | null;
    created_at: string;
    user?: {
        id: number;
        name: string;
        email: string;
        role?: string;
        role_label?: string;
    } | null;

    // Enriched presentation fields
    human_action?: string;
    category_key?: string;
    category_label?: string;
    affected_record?: AffectedRecord;
    human_description?: string;
    result?: 'success' | 'failed' | 'pending' | 'info';
    result_label?: string;
    formatted_changes?: FormattedChange[];
    formatted_metadata?: FormattedMetadata[];
};

export type AuditLogFilters = {
    search?: string;
    action?: string;
    category?: string;
    result?: string;
    user_id?: string;
    start_date?: string;
    end_date?: string;
};

export type CategoryOption = {
    value: string;
    label: string;
};

export type ActionOption = {
    value: string;
    label: string;
    category?: string;
};
