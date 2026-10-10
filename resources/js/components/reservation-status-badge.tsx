import { Badge } from '@/components/ui/badge';
import type { ReservationStatus } from '@/types';

type Props = {
    status: ReservationStatus;
    className?: string;
    dot?: boolean;
};

const statusConfig: Record<ReservationStatus, { label: string; className: string; dotClass: string }> = {
    pending: {
        label: 'Pending',
        className: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400 font-medium',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
    },
    confirmed: {
        label: 'Confirmed',
        className: 'border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 font-medium',
        dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    },
    checked_in: {
        label: 'Checked In',
        className: 'border-brand-success/30 bg-brand-success/10 text-brand-success font-medium',
        dotClass: 'bg-emerald-500',
    },
    checked_out: {
        label: 'Checked Out',
        className: 'border-border bg-secondary text-muted-foreground font-medium',
        dotClass: 'bg-muted-foreground',
    },
    cancelled: {
        label: 'Cancelled',
        className: 'border-destructive/30 bg-destructive/10 text-destructive font-medium',
        dotClass: 'bg-destructive',
    },
    no_show: {
        label: 'No-Show',
        className: 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold',
        dotClass: 'bg-amber-600 dark:bg-amber-400',
    },
};

export default function ReservationStatusBadge({ status, className, dot = false }: Props) {
    const config = statusConfig[status] ?? {
        label: status,
        className: 'border-border bg-muted text-muted-foreground',
        dotClass: 'bg-muted-foreground',
    };

    return (
        <Badge variant="outline" className={`inline-flex items-center gap-1.5 ${config.className} ${className ?? ''}`}>
            {dot && <span className={`size-1.5 rounded-full ${config.dotClass}`} aria-hidden="true" />}
            {config.label}
        </Badge>
    );
}
