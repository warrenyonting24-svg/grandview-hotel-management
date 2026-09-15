import type { ReactNode } from 'react';

export function EmptyState({
    title,
    description,
    action,
}: {
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-[1.5rem] border border-border bg-card px-6 py-12 text-center shadow-[0_12px_28px_rgba(15,28,46,0.04)]">
            <p className="font-serif text-xl text-foreground">{title}</p>
            {description && (
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                    {description}
                </p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

export function TableSkeleton() {
    return (
        <div className="flex min-h-48 flex-col justify-center gap-3 rounded-[1.5rem] border border-border bg-card px-6 py-10 shadow-[0_12px_28px_rgba(15,28,46,0.04)]" aria-hidden="true">
            <div className="h-3 w-1/3 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted" />
            <div className="h-3 w-2/5 rounded bg-muted" />
            <span className="sr-only">Loading</span>
        </div>
    );
}
