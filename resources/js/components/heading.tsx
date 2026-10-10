import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export default function Heading({
    title,
    description,
    eyebrow,
    badge,
    actions,
    variant = 'default',
    className,
}: {
    title: string;
    description?: string;
    eyebrow?: string;
    badge?: ReactNode;
    actions?: ReactNode;
    variant?: 'default' | 'small';
    className?: string;
}) {
    if (variant === 'small') {
        return (
            <header className={cn('space-y-1', className)}>
                <div className="flex items-center gap-2.5">
                    <h2 className="font-serif text-xl font-medium tracking-tight text-foreground">
                        {title}
                    </h2>
                    {badge}
                </div>
                {description && (
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>
                )}
            </header>
        );
    }

    return (
        <header
            className={cn(
                'flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between',
                className,
            )}
        >
            <div className="min-w-0 space-y-1.5">
                {eyebrow && (
                    <p className="text-[10px] font-semibold tracking-[0.24em] text-brand-gold-text uppercase">
                        {eyebrow}
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                        {title}
                    </h1>
                    {badge}
                </div>
                {description && (
                    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
            )}
        </header>
    );
}
