import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function DataTable({
    children,
    minWidthClass = 'min-w-[720px]',
    className,
}: {
    children: ReactNode;
    minWidthClass?: string;
    className?: string;
}) {
    return (
        <div className={cn('overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.03)]', className)}>
            <div className="overflow-x-auto">
                <table className={cn('w-full border-collapse text-left text-sm', minWidthClass)}>
                    {children}
                </table>
            </div>
        </div>
    );
}

export function DataTableHead({ children }: { children: ReactNode }) {
    return (
        <thead className="border-b border-border bg-brand-ivory-deep/70 dark:bg-brand-surface-raised/80">
            <tr className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                {children}
            </tr>
        </thead>
    );
}

export function DataTh({
    children,
    className,
    align = 'left',
}: {
    children?: ReactNode;
    className?: string;
    align?: 'left' | 'right' | 'center';
}) {
    return (
        <th
            scope="col"
            className={cn(
                'px-4 py-3 font-semibold text-foreground/80',
                align === 'right' && 'text-right',
                align === 'center' && 'text-center',
                className,
            )}
        >
            {children}
        </th>
    );
}

export function DataTd({
    children,
    className,
    align = 'left',
    mono = false,
}: {
    children?: ReactNode;
    className?: string;
    align?: 'left' | 'right' | 'center';
    mono?: boolean;
}) {
    return (
        <td
            className={cn(
                'px-4 py-3.5 align-middle',
                align === 'right' && 'text-right',
                align === 'center' && 'text-center',
                mono && 'font-mono text-xs tabular-nums',
                className,
            )}
        >
            {children}
        </td>
    );
}

export function DataRow({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <tr className={cn('border-b border-border/60 last:border-0 hover:bg-brand-ivory-deep/40 dark:hover:bg-brand-surface-raised/50 transition-colors', className)}>
            {children}
        </tr>
    );
}

export function MetricStrip({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div className={cn('grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.03)] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4', className)}>
            {children}
        </div>
    );
}

export function MetricCell({
    label,
    value,
    hint,
    className,
}: {
    label: string;
    value: ReactNode;
    hint?: string;
    className?: string;
}) {
    return (
        <div className={cn('p-5 sm:p-6', className)}>
            <span className="text-[10px] font-semibold tracking-[0.2em] text-brand-gold-text uppercase">
                {label}
            </span>
            <p className="mt-2 font-serif text-2xl font-normal text-foreground tabular-nums sm:text-3xl">
                {value}
            </p>
            {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
    );
}

export function Panel({
    title,
    description,
    action,
    children,
    className,
}: {
    title?: string;
    description?: string;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.03)]', className)}>
            {title && <PanelHeader title={title} description={description} action={action} />}
            {children}
        </div>
    );
}

export function PanelHeader({
    title,
    description,
    action,
}: {
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border/80 bg-brand-ivory-deep/30 px-6 py-4">
            <div>
                <h2 className="font-serif text-lg font-medium text-foreground">{title}</h2>
                {description && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
                )}
            </div>
            {action}
        </div>
    );
}
