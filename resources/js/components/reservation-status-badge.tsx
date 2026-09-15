import { Badge } from '@/components/ui/badge';
import type { ReservationStatus } from '@/types';

type Props = {
    status: ReservationStatus;
};

const statusConfig: Record<ReservationStatus, { label: string; className: string }> = {
    pending: {
        label: 'Pending',
        className: 'border-[#C8A96B]/40 bg-[#C8A96B]/15 text-[#8C6D27] dark:text-[#E2C78E]',
    },
    confirmed: {
        label: 'Confirmed',
        className: 'border-brand-burgundy/30 bg-brand-burgundy/10 text-brand-burgundy',
    },
    checked_in: {
        label: 'Checked In',
        className: 'border-brand-success/30 bg-brand-success/10 text-brand-success',
    },
    checked_out: {
        label: 'Checked Out',
        className: 'border-border bg-secondary text-muted-foreground',
    },
    cancelled: {
        label: 'Cancelled',
        className: 'border-destructive/25 bg-destructive/10 text-destructive',
    },
};

export default function ReservationStatusBadge({ status }: Props) {
    const config = statusConfig[status] ?? {
        label: status,
        className: 'border-border bg-muted text-muted-foreground',
    };

    return (
        <Badge variant="outline" className={config.className}>
            {config.label}
        </Badge>
    );
}
