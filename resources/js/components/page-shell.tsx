import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type PageWidth = 'standard' | 'wide' | 'narrow' | 'full';

const widthClasses: Record<PageWidth, string> = {
    standard: 'max-w-none',
    wide: 'max-w-none',
    narrow: 'max-w-4xl',
    full: 'max-w-none',
};

export function PageShell({
    children,
    narrow = false,
    width,
    className,
}: {
    children: ReactNode;
    narrow?: boolean;
    width?: PageWidth;
    className?: string;
}) {
    const resolvedWidth = narrow ? 'narrow' : (width ?? 'standard');

    return (
        <div
            className={cn(
                'w-full min-w-0 space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8',
                widthClasses[resolvedWidth],
                'print:m-0 print:max-w-none print:space-y-4 print:p-0',
                className,
            )}
        >
            {children}
        </div>
    );
}
