import { Badge } from '@/components/ui/badge';
import type { PaymentStatus } from '@/types';

type Props = {
    status: PaymentStatus;
};

const statusConfig: Record<string, { label: string; className: string }> = {
    paid: {
        label: 'Verified',
        className: 'border-emerald-600/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-medium',
    },
    verified: {
        label: 'Verified',
        className: 'border-emerald-600/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-medium',
    },
    pending: {
        label: 'Pending Review',
        className: 'border-amber-600/35 bg-amber-500/15 text-amber-800 dark:text-amber-300 font-medium',
    },
    rejected: {
        label: 'Rejected',
        className: 'border-rose-600/30 bg-rose-500/15 text-rose-800 dark:text-rose-300 font-medium',
    },
    failed: {
        label: 'Failed',
        className: 'border-rose-600/30 bg-rose-500/15 text-rose-800 dark:text-rose-300 font-medium',
    },
    refunded: {
        label: 'Refunded',
        className: 'border-indigo-600/30 bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 font-medium',
    },
    voided: {
        label: 'Voided',
        className: 'border-border bg-muted/60 text-muted-foreground font-medium',
    },
    cancelled: {
        label: 'Cancelled',
        className: 'border-border bg-muted/60 text-muted-foreground font-medium',
    },
};

export default function PaymentStatusBadge({ status }: Props) {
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
