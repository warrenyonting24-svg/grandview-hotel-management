import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type BookingStepItem = {
    number: number;
    key: string;
    label: string;
};

export const DEFAULT_BOOKING_STEPS: BookingStepItem[] = [
    { number: 1, key: 'room', label: 'Room' },
    { number: 2, key: 'details', label: 'Stay Details' },
    { number: 3, key: 'review', label: 'Review' },
    { number: 4, key: 'payment', label: 'Payment' },
    { number: 5, key: 'confirmed', label: 'Confirmation' },
];

interface BookingProgressProps {
    currentStep: number;
    steps?: BookingStepItem[];
    onStepClick?: (stepNumber: number) => void;
    className?: string;
}

/**
 * Reusable, responsive Booking Progress Indicator.
 * - Desktop: Complete horizontal workflow stepper with status rings, checkmarks, and brand labels.
 * - Mobile: Clean compact progress badge ("Step X of 5: [Label]") with sleek linear progress line.
 * - Accessible: aria-current="step", semantic list structure.
 */
export function BookingProgress({
    currentStep,
    steps = DEFAULT_BOOKING_STEPS,
    onStepClick,
    className,
}: BookingProgressProps) {
    const currentStepObj = steps.find((s) => s.number === currentStep) ?? steps[0];
    const progressPercent = Math.min(100, Math.max(0, ((currentStep - 1) / (steps.length - 1)) * 100));

    return (
        <nav
            aria-label="Booking Progress"
            className={cn('w-full', className)}
        >
            {/* ── Mobile Compact Stepper (< 640px) ── */}
            <div className="block sm:hidden">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground pb-2">
                    <span className="font-semibold text-brand-burgundy dark:text-brand-gold-text">
                        Step {currentStep} of {steps.length}
                    </span>
                    <span className="text-foreground font-semibold tracking-wide">
                        {currentStepObj.label}
                    </span>
                </div>
                {/* Compact progress bar */}
                <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuenow={currentStep}
                    aria-valuemin={1}
                    aria-valuemax={steps.length}
                    aria-label={`Step ${currentStep} of ${steps.length}: ${currentStepObj.label}`}
                >
                    <div
                        className="h-full bg-gradient-to-r from-brand-burgundy to-[#C8A96B] transition-[width] duration-300 ease-out"
                        style={{ width: `${progressPercent}%` }}
                    />
                </div>
            </div>

            {/* ── Desktop Full Stepper (>= 640px) ── */}
            <ol
                role="list"
                className="hidden sm:flex items-center justify-between gap-2 overflow-x-auto py-2 no-scrollbar"
            >
                {steps.map((step, idx) => {
                    const isCompleted = currentStep > step.number;
                    const isCurrent = currentStep === step.number;
                    const isFuture = currentStep < step.number;
                    const canNavigateBack = Boolean(onStepClick && isCompleted);

                    return (
                        <li key={step.key} className="flex flex-1 items-center gap-2 min-w-0">
                            <button
                                type="button"
                                disabled={!canNavigateBack}
                                onClick={() => canNavigateBack && onStepClick?.(step.number)}
                                aria-current={isCurrent ? 'step' : undefined}
                                className={cn(
                                    'group flex items-center gap-2.5 text-left text-xs font-medium transition-colors select-none',
                                    canNavigateBack && 'cursor-pointer hover:opacity-90',
                                    !canNavigateBack && 'cursor-default',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all duration-200',
                                        isCompleted &&
                                            'bg-emerald-600 text-white shadow-2xs',
                                        isCurrent &&
                                            'bg-brand-burgundy text-white shadow-xs ring-4 ring-brand-burgundy/15 dark:ring-brand-burgundy/30',
                                        isFuture &&
                                            'bg-muted text-muted-foreground border border-border',
                                    )}
                                >
                                    {isCompleted ? <Check className="size-3.5 stroke-[2.5]" /> : step.number}
                                </span>
                                <span
                                    className={cn(
                                        'truncate font-sans transition-colors',
                                        isCompleted && 'text-foreground font-medium',
                                        isCurrent && 'font-semibold text-foreground',
                                        isFuture && 'text-muted-foreground',
                                    )}
                                >
                                    {step.label}
                                </span>
                            </button>

                            {/* Connecting divider line between steps */}
                            {idx < steps.length - 1 && (
                                <div
                                    className={cn(
                                        'h-[2px] flex-1 mx-2 transition-colors',
                                        currentStep > step.number
                                            ? 'bg-emerald-500'
                                            : 'bg-border',
                                    )}
                                    aria-hidden="true"
                                />
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
