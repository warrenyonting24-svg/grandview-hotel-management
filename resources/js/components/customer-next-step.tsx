import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    BedDouble,
    CalendarCheck2,
    CalendarClock,
    CheckCircle2,
    Clock,
    CreditCard,
    FileText,
    Receipt,
    RotateCcw,
    Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Reservation } from '@/types';

const formatCurrency = (val: number | string | null | undefined) => {
    const num = Number(val || 0);
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

interface CustomerNextStepProps {
    reservation?: Reservation | null;
    stayPhase?:
        | 'in_residence'
        | 'overdue_checkout'
        | 'arriving_today'
        | 'upcoming_confirmed'
        | 'pending_approval'
        | 'none'
        | string;
    isOverdueCheckout?: boolean;
    className?: string;
    variant?: 'banner' | 'card' | 'hero';
}

export function CustomerNextStep({
    reservation,
    stayPhase = 'none',
    isOverdueCheckout = false,
    className,
    variant = 'card',
}: CustomerNextStepProps) {
    const remainingBalance = Number(reservation?.remaining_balance ?? 0);
    const hasRemainingBalance = remainingBalance > 0.01;
    const isPaid = !hasRemainingBalance;

    // Resolve Contextual Next Step Data
    let icon = BedDouble;
    let eyebrow = 'Next Step';
    let title = 'Find a room for your next stay.';
    let description =
        'Explore our collection of suites, select your dates, and reserve your luxury accommodation with ease.';
    let primaryAction = {
        label: 'Book a Room',
        href: '/booking',
        icon: Sparkles,
        variant: 'gold' as const,
    };
    let secondaryAction: { label: string; href: string; icon?: React.ComponentType<{ className?: string }> } | null =
        null;
    let badge = null;

    if (!reservation || stayPhase === 'none') {
        // No active reservation
        icon = BedDouble;
        eyebrow = 'Next Step';
        title = 'Find a room for your next stay.';
        description =
            'Explore our collection of suites, select your dates, and reserve your luxury accommodation with ease.';
        primaryAction = {
            label: 'Book a Room',
            href: '/booking',
            icon: Sparkles,
            variant: 'gold',
        };
        secondaryAction = {
            label: 'Explore Suites',
            href: '/rooms',
            icon: BedDouble,
        };
    } else if (reservation.status === 'cancelled') {
        // Cancelled reservation
        icon = RotateCcw;
        eyebrow = 'Reservation Cancelled';
        title = 'This reservation was cancelled.';
        description =
            'Looking to reschedule your trip? Browse our real-time suite availability for your upcoming travel dates.';
        primaryAction = {
            label: 'Book Another Room',
            href: '/booking',
            icon: Sparkles,
            variant: 'gold',
        };
        secondaryAction = {
            label: 'View Stay History',
            href: '/my-reservations',
        };
    } else if (reservation.status === 'checked_out') {
        // Completed stay
        icon = Receipt;
        eyebrow = 'Stay Completed';
        title = 'Your stay has been completed.';
        description = `Thank you for staying at Grandview Hotel & Suites. Your room folio ${reservation.reservation_number} is finalized.`;
        primaryAction = {
            label: 'View Folio / Invoice',
            href: `/my-reservations/${reservation.id}/folio`,
            icon: FileText,
            variant: 'gold',
        };
        secondaryAction = {
            label: 'Book Another Room',
            href: '/booking',
            icon: Sparkles,
        };
    } else if (isOverdueCheckout || stayPhase === 'overdue_checkout') {
        // Overdue departure
        icon = AlertTriangle;
        eyebrow = 'Departure Action Required';
        title = 'Scheduled check-out date has passed.';
        description = hasRemainingBalance
            ? `Your scheduled checkout date has passed. Please proceed to the Front Desk to finalize departure and settle your open folio balance of ${formatCurrency(remainingBalance)}.`
            : 'Your scheduled checkout date has passed. Please proceed to the Front Desk to finalize departure or request a stay extension.';
        badge = 'Overdue Departure';
        primaryAction = hasRemainingBalance
            ? {
                  label: `Settle Balance (${formatCurrency(remainingBalance)})`,
                  href: `/my-reservations/${reservation.id}#payment-section`,
                  icon: CreditCard,
                  variant: 'gold',
              }
            : {
                  label: 'View Stay Details',
                  href: `/my-reservations/${reservation.id}`,
                  icon: ArrowRight,
                  variant: 'gold',
              };
        secondaryAction = {
            label: 'View Guest Folio',
            href: `/my-reservations/${reservation.id}/folio`,
            icon: FileText,
        };
    } else if (stayPhase === 'in_residence' || reservation.status === 'checked_in') {
        // Active In Residence Stay
        if (hasRemainingBalance) {
            icon = CreditCard;
            eyebrow = 'Active Stay';
            title = `Enjoy your stay. Your current balance is ${formatCurrency(remainingBalance)}.`;
            description =
                'You can settle your open balance online or at the Front Desk anytime prior to your 12:00 PM check-out.';
            primaryAction = {
                label: 'Settle Balance',
                href: `/my-reservations/${reservation.id}#payment-section`,
                icon: CreditCard,
                variant: 'gold',
            };
            secondaryAction = {
                label: 'View Current Stay',
                href: `/my-reservations/${reservation.id}`,
                icon: ArrowRight,
            };
        } else {
            icon = CheckCircle2;
            eyebrow = 'Active Stay';
            title = "You're all set. Your stay is paid in full.";
            description =
                'Enjoy your stay at Grandview Hotel & Suites. Room amenities, housekeeping, and 24h concierge are ready anytime.';
            primaryAction = {
                label: 'View Stay Details',
                href: `/my-reservations/${reservation.id}`,
                icon: ArrowRight,
                variant: 'gold',
            };
            secondaryAction = {
                label: 'View Guest Folio',
                href: `/my-reservations/${reservation.id}/folio`,
                icon: FileText,
            };
        }
    } else if (stayPhase === 'arriving_today') {
        // Arriving Today
        icon = Clock;
        eyebrow = 'Arriving Today';
        title = 'We look forward to welcoming you today!';
        description = `Standard check-in begins at 2:00 PM. Have your government ID ready at the Front Desk for Room ${reservation.room?.room_number ?? ''}.`;
        primaryAction = {
            label: 'View Stay Details',
            href: `/my-reservations/${reservation.id}`,
            icon: ArrowRight,
            variant: 'gold',
        };
        secondaryAction = {
            label: 'Registration Card',
            href: `/my-reservations/${reservation.id}/registration-card`,
            icon: FileText,
        };
    } else if (reservation.status === 'pending' || stayPhase === 'pending_approval') {
        // Pending reservation
        icon = Clock;
        eyebrow = 'Booking Request Under Review';
        title = 'Your reservation request has been submitted.';
        description =
            'Our reservations team is verifying room allocation and payment details. You will receive an update shortly.';
        primaryAction = {
            label: 'View Reservation Status',
            href: `/my-reservations/${reservation.id}`,
            icon: ArrowRight,
            variant: 'gold',
        };
        secondaryAction = {
            label: 'My Bookings',
            href: '/my-reservations',
        };
    } else {
        // Upcoming Confirmed
        const arrivalFormatted = reservation.check_in_date
            ? formatDate(reservation.check_in_date)
            : 'your scheduled date';
        icon = CalendarCheck2;
        eyebrow = 'Upcoming Stay';
        title = `Your stay is confirmed for ${arrivalFormatted}.`;
        description = hasRemainingBalance
            ? `Your suite is confirmed. A remaining balance of ${formatCurrency(remainingBalance)} is due prior to or at check-in.`
            : 'Your suite is fully reserved and confirmed. We look forward to welcoming you to Grandview Hotel & Suites.';
        primaryAction = {
            label: 'View Reservation',
            href: `/my-reservations/${reservation.id}`,
            icon: ArrowRight,
            variant: 'gold',
        };
        secondaryAction = {
            label: 'Registration Card',
            href: `/my-reservations/${reservation.id}/registration-card`,
            icon: FileText,
        };
    }

    const IconComponent = icon;
    const PrimaryIcon = primaryAction.icon;
    const SecondaryIcon = secondaryAction?.icon;

    return (
        <aside
            aria-label="Next Step Guidance"
            className={cn(
                'relative overflow-hidden rounded-2xl border transition-all duration-200',
                isOverdueCheckout
                    ? 'border-amber-300/80 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20 shadow-xs'
                    : 'border-[#C8A96B]/30 bg-card shadow-xs',
                className
            )}
        >
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="flex items-start gap-3.5">
                    <div
                        className={cn(
                            'flex size-11 shrink-0 items-center justify-center rounded-xl border shadow-xs',
                            isOverdueCheckout
                                ? 'border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                                : 'border-[#C8A96B]/30 bg-[#0F1C2E] text-[#C8A96B] dark:bg-[#C8A96B]/15 dark:text-[#E2C78E]'
                        )}
                        aria-hidden="true"
                    >
                        <IconComponent className="size-5" />
                    </div>

                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C6D27] dark:text-[#C8A96B]">
                                {eyebrow}
                            </span>
                            {badge && (
                                <span className="rounded-full bg-amber-600/10 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300 border border-amber-500/20">
                                    {badge}
                                </span>
                            )}
                        </div>
                        <h3 className="font-serif text-lg font-semibold text-foreground sm:text-xl">
                            {title}
                        </h3>
                        <p className="max-w-2xl text-xs text-muted-foreground leading-relaxed">
                            {description}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0 pt-2 sm:pt-0">
                    <Button asChild variant={primaryAction.variant} size="sm" className="font-semibold shadow-xs">
                        <Link href={primaryAction.href} aria-label={primaryAction.label}>
                            <PrimaryIcon className="mr-1.5 size-4" aria-hidden="true" />
                            {primaryAction.label}
                        </Link>
                    </Button>

                    {secondaryAction && (
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="border-border text-foreground hover:bg-muted"
                        >
                            <Link href={secondaryAction.href} aria-label={secondaryAction.label}>
                                {SecondaryIcon && <SecondaryIcon className="mr-1.5 size-3.5 text-muted-foreground" aria-hidden="true" />}
                                {secondaryAction.label}
                            </Link>
                        </Button>
                    )}
                </div>
            </div>
        </aside>
    );
}
