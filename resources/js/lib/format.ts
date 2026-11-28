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

export function titleize(value: string | { name?: string; slug?: string } | null | undefined): string {
    if (!value) {
        return '';
    }

    const str = typeof value === 'string' ? value : (value.name ?? value.slug ?? '');

    return str
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatRoleLabel(role: string): string {
    switch (role) {
        case 'administrator':
            return 'Administrator';
        case 'reservation_staff':
            return 'Reservation Staff';
        case 'customer':
            return 'Customer';
        default:
            return titleize(role);
    }
}

export const formatRole = formatRoleLabel;
