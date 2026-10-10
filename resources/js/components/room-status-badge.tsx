import { Badge } from '@/components/ui/badge';
import type { RoomStatus } from '@/types';

type Props = {
    status: RoomStatus | string;
    className?: string;
    dot?: boolean;
};

const statusConfig: Record<string, { label: string; className: string; dotClass: string }> = {
    available: {
        label: 'Available',
        className: 'border-emerald-600/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-medium',
        dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    },
    reserved: {
        label: 'Reserved',
        className: 'border-border bg-secondary text-muted-foreground font-medium',
        dotClass: 'bg-muted-foreground',
    },
    occupied: {
        label: 'Occupied',
        className: 'border-brand-burgundy/30 bg-brand-burgundy/10 text-brand-burgundy dark:text-[#E2829D] font-medium',
        dotClass: 'bg-brand-burgundy dark:bg-[#E2829D]',
    },
    cleaning: {
        label: 'Cleaning',
        className: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-medium',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
    },
    maintenance: {
        label: 'Maintenance',
        className: 'border-orange-500/35 bg-orange-500/10 text-orange-800 dark:text-orange-300 font-medium',
        dotClass: 'bg-orange-500 dark:bg-orange-400',
    },
};

export default function RoomStatusBadge({ status, className, dot = false }: Props) {
    const key = (status || '').toLowerCase();
    const config = statusConfig[key] ?? {
        label: status ? status.replace(/[-_]/g, ' ') : 'Unknown',
        className: 'border-border bg-muted text-muted-foreground font-medium',
        dotClass: 'bg-muted-foreground',
    };

    return (
        <Badge variant="outline" className={`${config.className} ${className ?? ''}`}>
            {dot && <span className={`size-1.5 rounded-full ${config.dotClass}`} aria-hidden="true" />}
            {config.label}
        </Badge>
    );
}

export { RoomStatusBadge };
