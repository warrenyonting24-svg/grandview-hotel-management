import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function NativeSelect({
    className,
    children,
    ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <select
            className={cn(
                'h-10 w-full min-w-0 rounded-xl border border-input bg-card px-3.5 text-sm text-foreground shadow-xs outline-none transition-all duration-200',
                'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className,
            )}
            {...props}
        >
            {children}
        </select>
    );
}
