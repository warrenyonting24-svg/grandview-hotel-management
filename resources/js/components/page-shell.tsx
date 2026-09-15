import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageShell({
    children,
    narrow = false,
    className,
}: {
    children: ReactNode;
    narrow?: boolean;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'mx-auto w-full space-y-8 p-4 sm:p-6 lg:p-8',
                narrow ? 'max-w-4xl' : 'max-w-[1280px]',
                className,
            )}
        >
            {children}
        </div>
    );
}
