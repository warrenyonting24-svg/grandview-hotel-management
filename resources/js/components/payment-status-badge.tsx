import { Badge } from '@/components/ui/badge';
import type { PaymentStatus } from '@/types';

type Props = {
    status: PaymentStatus;
};

const statusConfig: Record<PaymentStatus, { label: string; className: string }> = {
    paid: {
        label: 'Paid',
        className: 'border-brand-success/30 bg-brand-success/10 text-brand-success font-medium',
    },
    refunded: {
        label: 'Refunded',
        className: 'border-[#C8A96B]/40 bg-[#C8A96B]/15 text-[#8C6D27] dark:text-[#E2C78E] font-medium',
    },
    voided: {
        label: 'Voided',
        className: 'border-destructive/25 bg-destructive/10 text-destructive',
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
