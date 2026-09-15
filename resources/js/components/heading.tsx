import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export default function Heading({
    title,
    description,
    eyebrow,
    actions,
    variant = 'default',
    className,
}: {
    title: string;
    description?: string;
    eyebrow?: string;
    actions?: ReactNode;
    variant?: 'default' | 'small';
    className?: string;
}) {
    if (variant === 'small') {
        return (
            <header className={cn('space-y-1', className)}>
                <h2 className="font-serif text-xl font-medium tracking-tight text-foreground">
                    {title}
                </h2>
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
                'flex flex-col gap-4 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between',
                className,
            )}
        >
            <div className="min-w-0 space-y-2">
                {eyebrow && (
                    <p className="text-[11px] font-semibold tracking-[0.22em] text-[#C8A96B] dark:text-[#E2C78E] uppercase">
                        {eyebrow}
                    </p>
                )}
                <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
                    {title}
                </h1>
                {description && (
                    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2">{actions}</div>
            )}
        </header>
    );
}
