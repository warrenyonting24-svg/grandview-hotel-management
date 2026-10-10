import { Link } from '@inertiajs/react';
import {
    BedDouble,
    CalendarCheck,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    CreditCard,
    DoorOpen,
    Eye,
    KeyRound,
    LogOut,
    Sparkles,
    UserCheck,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Reservation } from '@/types';

type StepStatus = 'completed' | 'current' | 'upcoming';

interface TimelineStep {
    id: string;
    title: string;
    description: string;
    actionLabel?: string;
    actionHref?: string;
    status: StepStatus;
    statusLabel: string;
    icon: React.ComponentType<{ className?: string }>;
}

interface CustomerTutorialTimelineProps {
    reservation: Reservation | null;
    hasCustomerAccount: boolean;
}

export function CustomerTutorialTimeline({
    reservation,
    hasCustomerAccount = true,
}: CustomerTutorialTimelineProps) {
    const [isDismissed, setIsDismissed] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);

    if (isDismissed) {
        return null;
    }

    // Determine state of the 9 hotel stay journey steps based on real DB status
    // Steps required:
    // 1. Account creation
    // 2. Browse/select room
    // 3. Booking
    // 4. Payment
    // 5. Payment verification
    // 6. Booking confirmation
    // 7. Check-in
    // 8. Stay
    // 9. Check-out

    const resStatus = reservation?.status; // 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled'
    const totalPaid = Number(reservation?.total_paid ?? 0);
    const totalAmount = Number(reservation?.total_amount ?? 0);
    const hasPaid = totalPaid >= totalAmount && totalAmount > 0;
    const hasPendingPayment = (reservation?.payments && reservation.payments.length > 0) || Boolean(reservation);

    // Compute status for each step
    // 1. Account creation: Always completed if on dashboard
    const step1Status: StepStatus = 'completed';

    // 2. Browse/select room
    const step2Status: StepStatus = reservation ? 'completed' : 'current';

    // 3. Booking
    const step3Status: StepStatus = reservation ? 'completed' : 'upcoming';

    // 4. Payment
    let step4Status: StepStatus = 'upcoming';
    if (!reservation) {
        step4Status = 'upcoming';
    } else if (hasPaid || (reservation.payments && reservation.payments.length > 0)) {
        step4Status = 'completed';
    } else {
        step4Status = 'current';
    }

    // 5. Payment verification
    let step5Status: StepStatus = 'upcoming';
    if (!reservation) {
        step5Status = 'upcoming';
    } else if (resStatus === 'confirmed' || resStatus === 'checked_in' || resStatus === 'checked_out' || hasPaid) {
        step5Status = 'completed';
    } else if (step4Status === 'completed' && resStatus === 'pending') {
        step5Status = 'current';
    }

    // 6. Booking confirmation
    let step6Status: StepStatus = 'upcoming';
    if (!reservation) {
        step6Status = 'upcoming';
    } else if (resStatus === 'confirmed' || resStatus === 'checked_in' || resStatus === 'checked_out') {
        step6Status = 'completed';
    } else if (step5Status === 'current' || (resStatus === 'pending' && step4Status === 'completed')) {
        step6Status = 'upcoming';
    }

    // 7. Check-in
    let step7Status: StepStatus = 'upcoming';
    if (resStatus === 'checked_in' || resStatus === 'checked_out') {
        step7Status = 'completed';
    } else if (resStatus === 'confirmed') {
        step7Status = 'current';
    }

    // 8. Stay
    let step8Status: StepStatus = 'upcoming';
    if (resStatus === 'checked_out') {
        step8Status = 'completed';
    } else if (resStatus === 'checked_in') {
        step8Status = 'current';
    }

    // 9. Check-out
    let step9Status: StepStatus = 'upcoming';
    if (resStatus === 'checked_out') {
        step9Status = 'completed';
    } else if (resStatus === 'checked_in') {
        step9Status = 'upcoming';
    }

    const steps: TimelineStep[] = [
        {
            id: 'account',
            title: '1. Account Creation',
            description: 'Your Grandview customer profile is registered and authenticated.',
            status: step1Status,
            statusLabel: 'Completed',
            icon: UserCheck,
        },
        {
            id: 'browse',
            title: '2. Select Room',
            description: 'Explore available luxury rooms and suites matching your stay dates.',
            actionLabel: step2Status === 'current' ? 'Browse Rooms' : undefined,
            actionHref: '/rooms',
            status: step2Status,
            statusLabel: step2Status === 'completed' ? 'Room Chosen' : 'In Progress',
            icon: BedDouble,
        },
        {
            id: 'booking',
            title: '3. Booking Placement',
            description: reservation
                ? `Booking #${reservation.reservation_number} submitted with guest details.`
                : 'Select your stay dates and guest count to create a reservation.',
            actionLabel: !reservation ? 'Book a Room' : undefined,
            actionHref: '/booking',
            status: step3Status,
            statusLabel: step3Status === 'completed' ? 'Booked' : 'Upcoming',
            icon: CalendarCheck,
        },
        {
            id: 'payment',
            title: '4. Settle Payment',
            description: 'Choose your payment method: GCash, Bank Transfer, Card, or Cash.',
            actionLabel: step4Status === 'current' && reservation ? 'View & Settle' : undefined,
            actionHref: reservation ? `/my-reservations/${reservation.id}` : undefined,
            status: step4Status,
            statusLabel: step4Status === 'completed' ? 'Payment Submitted' : (step4Status === 'current' ? 'Action Needed' : 'Upcoming'),
            icon: CreditCard,
        },
        {
            id: 'verification',
            title: '5. Payment Verification',
            description: 'Hotel finance desk verifies bank or e-wallet transfer references.',
            actionLabel: step5Status === 'current' && reservation ? 'Check Review' : undefined,
            actionHref: reservation ? `/my-reservations/${reservation.id}` : undefined,
            status: step5Status,
            statusLabel: step5Status === 'completed' ? 'Verified' : (step5Status === 'current' ? 'Under Review' : 'Upcoming'),
            icon: Clock,
        },
        {
            id: 'confirmation',
            title: '6. Confirmation',
            description: 'Reservation is officially approved with room assignment locked in.',
            actionLabel: (step6Status === 'completed' || step6Status === 'upcoming') && reservation ? 'View Reservation' : undefined,
            actionHref: reservation ? `/my-reservations/${reservation.id}` : undefined,
            status: step6Status,
            statusLabel: step6Status === 'completed' ? 'Confirmed' : 'Pending Approval',
            icon: Sparkles,
        },
        {
            id: 'checkin',
            title: '7. Arrival & Check-In',
            description: 'Present valid ID at the front desk (from 2:00 PM) to receive your keycard.',
            status: step7Status,
            statusLabel: step7Status === 'completed' ? 'Checked In' : (step7Status === 'current' ? 'Ready for Arrival' : 'Upcoming'),
            icon: DoorOpen,
        },
        {
            id: 'stay',
            title: '8. Hotel Stay',
            description: 'Enjoy 24/7 room service, pool access, fast Wi-Fi, and amenities.',
            status: step8Status,
            statusLabel: step8Status === 'completed' ? 'Stay Completed' : (step8Status === 'current' ? 'In Residence' : 'Upcoming'),
            icon: KeyRound,
        },
        {
            id: 'checkout',
            title: '9. Express Check-Out',
            description: 'Settle any incidental room charges and return keys by 12:00 PM.',
            status: step9Status,
            statusLabel: step9Status === 'completed' ? 'Checked Out' : 'Upcoming',
            icon: LogOut,
        },
    ];

    const currentStepIndex = steps.findIndex((s) => s.status === 'current');
    const completedCount = steps.filter((s) => s.status === 'completed').length;
    const progressPercent = Math.round((completedCount / steps.length) * 100);

    return (
        <section
            aria-label="Customer Journey Timeline"
            className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-all"
        >
            {/* Header with Title, Progress, Minimize & Dismiss Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C8A96B]">
                            Hotel Journey Guide
                        </span>
                        <span className="rounded-full bg-[#0F1C2E]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0F1C2E] dark:bg-[#C8A96B]/15 dark:text-[#E2C78E]">
                            Step {currentStepIndex !== -1 ? currentStepIndex + 1 : completedCount} of 9
                        </span>
                    </div>
                    <h2 className="font-serif text-lg font-bold text-foreground">
                        Your Stay Journey with Grandview
                    </h2>
                </div>

                <div className="flex items-center gap-2">
                    {/* Progress Bar indicator */}
                    <div className="hidden sm:flex items-center gap-2 mr-2">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full bg-emerald-600 transition-all duration-500"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                        <span className="text-xs font-semibold text-muted-foreground">
                            {progressPercent}%
                        </span>
                    </div>

                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsMinimized(!isMinimized)}
                        className="h-8 px-2 text-muted-foreground hover:text-foreground"
                        title={isMinimized ? 'Expand timeline' : 'Minimize timeline'}
                    >
                        {isMinimized ? (
                            <>
                                <ChevronDown className="mr-1 h-4 w-4" />
                                <span className="text-xs">Expand</span>
                            </>
                        ) : (
                            <>
                                <ChevronUp className="mr-1 h-4 w-4" />
                                <span className="text-xs">Minimize</span>
                            </>
                        )}
                    </Button>

                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setIsDismissed(true)}
                        className="size-8 text-muted-foreground hover:text-foreground"
                        title="Dismiss tutorial guide"
                        aria-label="Dismiss guide"
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* Collapsed view summary */}
            {isMinimized && (
                <div className="pt-3 text-xs text-muted-foreground flex items-center justify-between">
                    <span>
                        Currently at:{' '}
                        <strong className="text-foreground">
                            {currentStepIndex !== -1 ? steps[currentStepIndex].title : 'Stay completed'}
                        </strong>
                    </span>
                    <button
                        onClick={() => setIsMinimized(false)}
                        className="text-[#C8A96B] hover:underline font-semibold"
                    >
                        View all 9 steps
                    </button>
                </div>
            )}

            {/* Expanded 9-Step Timeline Content */}
            {!isMinimized && (
                <div className="pt-5">
                    {/* Horizontal scroll on mobile / tablet, clean grid on desktop */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3.5">
                        {steps.map((step, idx) => {
                            const Icon = step.icon;
                            const isCompleted = step.status === 'completed';
                            const isCurrent = step.status === 'current';
                            const isUpcoming = step.status === 'upcoming';

                            return (
                                <div
                                    key={step.id}
                                    className={cn(
                                        'relative flex flex-col justify-between rounded-xl border p-4 transition-all',
                                        isCompleted &&
                                            'border-emerald-600/30 bg-emerald-50/20 dark:border-emerald-900/40 dark:bg-emerald-950/10',
                                        isCurrent &&
                                            'border-[#C8A96B] bg-card shadow-xs ring-1 ring-[#C8A96B]',
                                        isUpcoming &&
                                            'border-border bg-muted/30 opacity-70'
                                    )}
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2">
                                            <div
                                                className={cn(
                                                    'flex size-8 items-center justify-center rounded-lg text-xs font-semibold',
                                                    isCompleted && 'bg-emerald-600 text-white',
                                                    isCurrent && 'bg-brand-navy text-white dark:bg-[#C8A96B] dark:text-[#0A1422]',
                                                    isUpcoming && 'bg-muted text-muted-foreground'
                                                )}
                                            >
                                                {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                                            </div>

                                            <span
                                                className={cn(
                                                    'text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full',
                                                    isCompleted && 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400',
                                                    isCurrent && 'bg-amber-600/15 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 font-extrabold',
                                                    isUpcoming && 'text-muted-foreground'
                                                )}
                                            >
                                                {step.statusLabel}
                                            </span>
                                        </div>

                                        <h3 className="font-semibold text-xs text-foreground">
                                            {step.title}
                                        </h3>
                                        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                                            {step.description}
                                        </p>
                                    </div>

                                    {step.actionLabel && step.actionHref && (
                                        <div className="mt-3 pt-2 border-t border-border">
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                                className="h-7 w-full text-xs font-semibold border-brand-navy text-brand-navy hover:bg-brand-navy hover:text-white dark:border-[#C8A96B] dark:text-[#C8A96B] dark:hover:bg-[#C8A96B] dark:hover:text-[#0A1422]"
                                            >
                                                <Link href={step.actionHref}>{step.actionLabel}</Link>
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </section>
    );
}
