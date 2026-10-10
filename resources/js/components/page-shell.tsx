import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type PageWidth = 'standard' | 'wide' | 'narrow' | 'full';

const widthClasses: Record<PageWidth, string> = {
    standard: 'max-w-[1280px]',
    wide: 'max-w-[1440px]',
    narrow: 'max-w-4xl',
    full: 'max-w-full',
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
                'mx-auto w-full space-y-8 p-4 sm:p-6 lg:p-8',
                widthClasses[resolvedWidth],
                'print:m-0 print:max-w-none print:space-y-4 print:p-0',
                className,
            )}
        >
            {children}
        </div>
    );
}
