import type { HTMLAttributes } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

export interface GrandviewLoaderProps extends HTMLAttributes<HTMLDivElement> {
    /**
     * Visual presentation variant.
     * - 'full-screen': Fixed high z-index overlay covering viewport (default).
     * - 'page': Centered within a relative page or main container.
     * - 'inline': Compact size for embedded cards, tabs, or panels.
     */
    variant?: 'full-screen' | 'page' | 'inline';

    /**
     * Primary status message.
     * Defaults to "Preparing your Grandview experience..."
     */
    message?: string;

    /**
     * Optional secondary subtext / detail line.
     */
    subtext?: string;

    /**
     * Optional deterministic progress percentage (0 - 100).
     * If undefined, a refined indeterminate line animation is used.
     */
    progress?: number;

    /**
     * Accessible status label for assistive technologies.
     */
    ariaLabel?: string;
}

export function GrandviewLoader({
    variant = 'full-screen',
    message = 'Preparing your Grandview experience...',
    subtext,
    progress,
    ariaLabel,
    className,
    ...props
}: GrandviewLoaderProps) {
    const isDeterminate = typeof progress === 'number' && progress >= 0 && progress <= 100;

    const content = (
        <div
            className={cn(
                'flex flex-col items-center text-center transition-all duration-300',
                variant === 'inline' ? 'space-y-3' : 'space-y-5',
            )}
        >
            {/* ── Grandview Hotel Monogram Icon ── */}
            <div
                className={cn(
                    'flex shrink-0 items-center justify-center rounded-2xl border border-[#C8A96B]/35 bg-[#7D1838] text-white shadow-xs select-none transition-transform duration-300',
                    variant === 'inline' ? 'size-10 rounded-xl' : 'size-14 rounded-2xl',
                )}
                aria-hidden="true"
            >
                <AppLogoIcon
                    className={cn(
                        'font-serif font-medium text-[#F8F5EF]',
                        variant === 'inline' ? 'text-xl' : 'text-3xl',
                    )}
                />
            </div>

            {/* ── Grandview Wordmark ── */}
            <div className="flex flex-col items-center leading-none select-none">
                <span
                    className={cn(
                        'font-serif font-semibold tracking-[0.24em] text-[#0F1C2E] dark:text-[#F8F5EF]',
                        variant === 'inline' ? 'text-xs' : 'text-base sm:text-lg',
                    )}
                >
                    GRANDVIEW
                </span>
                <span
                    className={cn(
                        'font-sans font-semibold tracking-[0.32em] text-[#C8A96B] uppercase',
                        variant === 'inline' ? 'text-[7.5px] mt-1' : 'text-[9px] mt-1.5',
                    )}
                >
                    HOTEL &amp; SUITES
                </span>
            </div>

            {/* ── Understated Hotel Progress Line ── */}
            <div
                className={cn(
                    'relative h-[2px] rounded-full overflow-hidden bg-[#E9E2D7] dark:bg-[#1E334F] transition-all duration-300',
                    variant === 'inline' ? 'w-28 mt-1' : 'w-48 sm:w-60 mt-2',
                    !isDeterminate && 'animate-grandview-line',
                )}
                role="progressbar"
                aria-valuenow={isDeterminate ? Math.round(progress) : undefined}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={ariaLabel || message}
            >
                {isDeterminate && (
                    <div
                        className="h-full rounded-full bg-[#C8A96B] transition-[width] duration-300 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                )}
            </div>

            {/* ── Primary Status Text ── */}
            {message && (
                <p
                    className={cn(
                        'font-sans font-medium text-[#606873] dark:text-[#9BA3AF] animate-grandview-text transition-colors duration-200',
                        variant === 'inline' ? 'text-[11px] tracking-wide' : 'text-xs tracking-wider uppercase',
                    )}
                >
                    {message}
                </p>
            )}

            {/* ── Optional Subtext ── */}
            {subtext && variant !== 'inline' && (
                <p className="text-[11px] text-[#8A929E] dark:text-[#64748B] tracking-normal max-w-xs -mt-3">
                    {subtext}
                </p>
            )}

            {/* Hidden accessibility text for screen readers */}
            <span className="sr-only">
                {ariaLabel || message || 'Loading Grandview Hotel & Suites...'}
            </span>
        </div>
    );

    if (variant === 'inline') {
        return (
            <div
                role="status"
                aria-live="polite"
                aria-busy="true"
                className={cn('flex items-center justify-center py-4 px-2', className)}
                {...props}
            >
                {content}
            </div>
        );
    }

    if (variant === 'page') {
        return (
            <div
                role="status"
                aria-live="polite"
                aria-busy="true"
                className={cn(
                    'relative flex min-h-[360px] w-full flex-1 flex-col items-center justify-center p-8 bg-transparent',
                    className,
                )}
                {...props}
            >
                {content}
            </div>
        );
    }

    // Default: 'full-screen' overlay with calm luxury background
    return (
        <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            className={cn(
                'fixed inset-0 z-[9999] flex flex-col items-center justify-center',
                'bg-[#F8F5EF] text-[#20242B] dark:bg-[#0A1422] dark:text-[#F8F5EF]',
                'transition-opacity duration-300 backdrop-blur-xs select-none',
                className,
            )}
            {...props}
        >
            {content}
        </div>
    );
}

export default GrandviewLoader;
