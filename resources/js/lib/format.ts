export function formatCurrency(value: string | number | null | undefined): string {
    const num = typeof value === 'string' ? parseFloat(value) : (value ?? 0);

    return `₱${Number.isFinite(num) ? num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }) : '0.00'}`;
}

export function formatDate(dateStr?: string | null): string {
    if (!dateStr) {
        return '—';
    }

    return new Date(`${dateStr.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

export function formatShortDate(dateStr?: string | null): string {
    if (!dateStr) {
        return '—';
    }

    return new Date(`${dateStr.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

export function formatDateRange(from?: string | null, to?: string | null): string {
    return `${formatShortDate(from)} → ${formatShortDate(to)}`;
}

export function titleize(value: string): string {
    return value
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatRoleLabel(role: string): string {
    switch (role) {
        case 'super_admin':
            return 'Super Admin';
        case 'admin':
            return 'Admin';
        case 'manager':
            return 'Manager';
        case 'front_desk':
            return 'Front Desk';
        case 'housekeeping':
            return 'Housekeeping';
        case 'finance':
            return 'Finance';
        case 'customer':
            return 'Customer';
        default:
            return titleize(role);
    }
}

export const formatRole = formatRoleLabel;
