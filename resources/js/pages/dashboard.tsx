import { Head, Link } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    ArrowUpRight,
    BedDouble,
    Calendar,
    CheckCircle2,
    Clock,
    Coffee,
    CreditCard,
    DoorOpen,
    Info,
    Sparkles,
    Wifi,
} from 'lucide-react';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import { index as reservationsIndex } from '@/actions/App/Http/Controllers/ReservationController';
import { index as roomsIndex } from '@/actions/App/Http/Controllers/RoomController';
import { DashboardLiveMovements } from '@/components/dashboard/dashboard-live-movements';
import { DashboardOperationalLedger } from '@/components/dashboard/dashboard-operational-ledger';
import { DashboardRecentPayments } from '@/components/dashboard/dashboard-recent-payments';
import { DashboardRecentReservations } from '@/components/dashboard/dashboard-recent-reservations';
import { CustomerNextStep } from '@/components/customer-next-step';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import RoomImage from '@/components/room-image';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDateRange, titleize } from '@/lib/format';
import { dashboard } from '@/routes';
import type { Payment, Reservation } from '@/types';

type DashboardStats = {
    total_rooms: number;
    available_rooms: number;
    occupied_rooms: number;
    maintenance_rooms: number;
    inactive_rooms: number;
    today_arrivals_count: number;
    today_departures_count: number;
    current_stays_count: number;
    today_payments_total: number;
};

type RoomOverview = {
    available: number;
    occupied: number;
    reserved: number;
    cleaning: number;
    maintenance: number;
    inactive: number;
    total: number;
};

type StaffDashboardProps = {
    stats: DashboardStats;
    roomOverview: RoomOverview;
    todayArrivals: Reservation[];
    todayDepartures: Reservation[];
    currentStays: Reservation[];
    recentReservations: Reservation[];
    recentPayments: Payment[];
    isAccountant: boolean;
    isCustomer?: false;
    userRole: string | null;
    showAdministrativeData?: boolean;
    canViewFinancials?: boolean;
    canViewReservations?: boolean;
    canViewHousekeeping?: boolean;
    canViewReports?: boolean;
    canRunNightAudit?: boolean;
};

type CustomerDashboardProps = {
    isCustomer: true;
    isAccountant: false;
    userRole: string | null;
    showAdministrativeData: false;
    customerName: string;
    primaryReservation: Reservation | null;
    hasActiveOrUpcomingStay?: boolean;
    stayPhase?:
        | 'in_residence'
        | 'overdue_checkout'
        | 'arriving_today'
        | 'upcoming_confirmed'
        | 'pending_approval'
        | 'recent_completed'
        | 'none';
    isOverdueCheckout?: boolean;
    recentReservations: Reservation[];
};

type Props = StaffDashboardProps | CustomerDashboardProps;

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr.slice(0, 10) + 'T00:00:00').toLocaleDateString(
        'en-US',
        {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        },
    );
};

export default function Dashboard(props: Props) {
    if (props.isCustomer) {
        const {
            customerName,
            primaryReservation,
            recentReservations,
            stayPhase = 'none',
            isOverdueCheckout = false,
        } = props;
        const firstName = customerName.trim().split(/\s+/)[0] || customerName;
        const historyReservations = recentReservations.filter(
            (reservation) => reservation.id !== primaryReservation?.id,
        );

        // Compute actual stay financial state
        const remainingBalance = Number(primaryReservation?.remaining_balance ?? 0);
        const totalCharges = Number(
            primaryReservation?.total_charges ?? primaryReservation?.total_amount ?? 0,
        );
        const totalPaid = Number(primaryReservation?.total_paid ?? 0);
        const isPaid = remainingBalance <= 0;

        const rejectedPayment = primaryReservation?.payments?.find((p) => p.status === 'rejected');
        const hasRejectedPayment = Boolean(rejectedPayment);
        const isPendingPayment = primaryReservation?.payments?.some((p) => p.status === 'pending');

        // Dynamic Hero Heading and Contextual Subtitle
        let heroSubtitle =
            'Plan your next luxury escape with panoramic city views and world-class hospitality.';
        let heroTagline = 'Welcome to Grandview Hotel & Suites';

        if (stayPhase === 'in_residence') {
            heroTagline = 'Currently In Residence · Welcome Home';
            heroSubtitle =
                'Enjoy your stay at Grandview Hotel & Suites. Room amenities, 24h concierge, and folio settlement are ready below.';
        } else if (stayPhase === 'overdue_checkout') {
            heroTagline = 'Departure Schedule Notice';
            heroSubtitle =
                'Your scheduled checkout has passed. Please contact the Front Desk or settle your balance to finalize departure.';
        } else if (stayPhase === 'arriving_today') {
            heroTagline = 'Arriving Today · Express Check-In Ready';
            heroSubtitle =
                'Your suite is being prepared for arrival starting at 2:00 PM. Present your ID at the Front Desk for keycard pickup.';
        } else if (stayPhase === 'upcoming_confirmed') {
            heroTagline = 'Upcoming Confirmed Reservation';
            heroSubtitle =
                'Your next stay is confirmed. We look forward to welcoming you to Bonifacio Global City.';
        } else if (stayPhase === 'pending_approval') {
            heroTagline = 'Reservation Request Received';
            heroSubtitle =
                'Our reservation team is reviewing your booking details. Your suite is temporarily held.';
        } else if (stayPhase === 'recent_completed') {
            heroTagline = 'Guest Folio & Travel History';
            heroSubtitle =
                'Thank you for staying with us. Review your stay receipts and book your next visit anytime.';
        }

        return (
            <>
                <Head title="Guest Portal · Grandview Hotel & Suites" />
                <PageShell className="max-w-6xl space-y-6">
                    {/* Hero Section */}
                    <header
                        role="banner"
                        aria-label="Guest Welcome Banner"
                        className="relative overflow-hidden rounded-2xl border border-[#E9E2D7]/80 dark:border-white/10 bg-brand-navy text-white shadow-sm"
                    >
                        {/* Decorative subtle ambient pattern */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-16 -top-24 size-96 rounded-full bg-brand-gold/10 blur-3xl"
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-16 -bottom-24 size-80 rounded-full bg-brand-burgundy/20 blur-3xl"
                        />

                        <div className="relative z-10 flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-9">
                            <div className="max-w-2xl space-y-2">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-brand-gold">
                                    {heroTagline}
                                </p>
                                <h1 className="font-serif text-2xl font-medium tracking-tight text-white sm:text-3xl lg:text-4xl">
                                    Welcome back, {firstName}
                                </h1>
                                <p className="max-w-xl text-sm leading-relaxed text-[#E4D9CC]">
                                    {heroSubtitle}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    asChild
                                    variant="gold"
                                    className="font-semibold shadow-xs"
                                >
                                    <Link href={CustomerBookingController.create()}>
                                        <Sparkles className="mr-2 size-4" aria-hidden="true" />
                                        Book a Room
                                    </Link>
                                </Button>

                                {/* Fixed interactive secondary button with high contrast and proper text on dark navy */}
                                <Button
                                    asChild
                                    variant="ghost"
                                    aria-label="View all my reservations"
                                    className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white backdrop-blur-xs font-medium"
                                >
                                    <Link href={CustomerBookingController.reservations()}>
                                        <Calendar className="mr-2 size-4" aria-hidden="true" />
                                        My Bookings
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </header>

                    {/* Context-Aware "What Should I Do Next?" Guidance Banner */}
                    <CustomerNextStep
                        reservation={primaryReservation}
                        stayPhase={stayPhase}
                        isOverdueCheckout={isOverdueCheckout}
                    />

                    {/* Primary Stay Card (In Residence / Overdue / Upcoming / Recent Completed) */}
                    {primaryReservation ? (
                        <section
                            aria-labelledby="active-stay-heading"
                            className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_10px_30px_rgba(15,28,46,0.05)]"
                        >
                            <div className="grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                                {/* Suite Visual Showcase */}
                                <div className="relative min-h-[16rem] md:min-h-full">
                                    <RoomImage
                                        src={primaryReservation.room?.image_url}
                                        alt={
                                            primaryReservation.room
                                                ? `Grandview Suite Room ${primaryReservation.room.room_number}`
                                                : 'Grandview Accommodations'
                                        }
                                        className="h-full min-h-[16rem] w-full object-cover md:min-h-[30rem]"
                                        interactive
                                    />
                                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-5 sm:p-6 text-white">
                                        <div className="flex items-center gap-2">
                                            <span className="size-2 rounded-full bg-brand-gold animate-pulse" />
                                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C8A96B]">
                                                {stayPhase === 'recent_completed'
                                                    ? 'Completed Stay Accommodation'
                                                    : 'Reserved Suite'}
                                            </p>
                                        </div>
                                        <p className="mt-1 font-serif text-2xl font-medium sm:text-3xl text-white">
                                            {primaryReservation.room
                                                ? `Room ${primaryReservation.room.room_number}`
                                                : 'Grandview Suite'}
                                        </p>
                                        {primaryReservation.room && (
                                            <p className="mt-1 text-xs text-white/80">
                                                Floor {primaryReservation.room.floor} · Capacity{' '}
                                                {primaryReservation.room.capacity} Guests ·{' '}
                                                {titleize(primaryReservation.room.room_type)}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Stay Details & Financial Status */}
                                <div className="flex flex-col justify-between gap-6 p-5 sm:p-7 lg:p-8">
                                    <div className="space-y-5">
                                        {/* Status Strip & Reservation Reference */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                                            <div>
                                                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-burgundy dark:text-[#E2C78E]">
                                                    {stayPhase === 'in_residence'
                                                        ? 'Currently In Residence'
                                                        : stayPhase === 'overdue_checkout'
                                                          ? 'Stay Overdue for Departure'
                                                          : stayPhase === 'arriving_today'
                                                            ? 'Arriving Today'
                                                            : stayPhase === 'upcoming_confirmed'
                                                              ? 'Upcoming Stay'
                                                              : stayPhase === 'pending_approval'
                                                                ? 'Booking Under Review'
                                                                : 'Past Stay Summary'}
                                                </span>
                                                <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                                                    #{primaryReservation.reservation_number}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {isOverdueCheckout && (
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
                                                        <Clock className="size-3" aria-hidden="true" /> Overdue
                                                    </span>
                                                )}
                                                <ReservationStatusBadge
                                                    status={primaryReservation.status}
                                                />
                                            </div>
                                        </div>

                                        {/* Room Type & Highlights */}
                                        <div>
                                            <h2
                                                id="active-stay-heading"
                                                className="font-serif text-2xl font-medium text-foreground sm:text-3xl"
                                            >
                                                {primaryReservation.room
                                                    ? titleize(primaryReservation.room.room_type)
                                                    : 'Grandview Luxury Suite'}
                                            </h2>
                                            <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                                                Complimentary artisanal breakfast, high-speed Wi-Fi, 24-hour concierge, and rooftop infinity pool access included with every stay.
                                            </p>
                                        </div>

                                        {/* Check-In / Check-Out Schedule Cards */}
                                        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-muted/40 p-4 text-xs sm:grid-cols-3">
                                            <div>
                                                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Check-In
                                                </span>
                                                <p className="mt-1 font-semibold text-foreground text-sm">
                                                    {formatDate(primaryReservation.check_in_date)}
                                                </p>
                                                <span className="text-[11px] text-muted-foreground font-medium">
                                                    From 2:00 PM
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Check-Out
                                                </span>
                                                <p
                                                    className={`mt-1 font-semibold text-sm ${
                                                        isOverdueCheckout
                                                            ? 'text-red-700 dark:text-red-400 font-bold'
                                                            : 'text-foreground'
                                                    }`}
                                                >
                                                    {formatDate(primaryReservation.check_out_date)}
                                                </p>
                                                <span
                                                    className={`text-[11px] font-medium ${
                                                        isOverdueCheckout
                                                            ? 'text-red-600 dark:text-red-400 font-semibold'
                                                            : 'text-muted-foreground'
                                                    }`}
                                                >
                                                    {isOverdueCheckout ? 'Overdue (By 12:00 PM)' : 'By 12:00 PM'}
                                                </span>
                                            </div>
                                            <div className="col-span-2 sm:col-span-1 border-t border-border/60 pt-2 sm:border-t-0 sm:pt-0">
                                                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Duration & Guests
                                                </span>
                                                <p className="mt-1 font-semibold text-foreground text-sm">
                                                    {primaryReservation.number_of_nights}{' '}
                                                    {primaryReservation.number_of_nights === 1
                                                        ? 'night'
                                                        : 'nights'}
                                                </p>
                                                <span className="text-[11px] text-muted-foreground font-medium">
                                                    {primaryReservation.adults} adult
                                                    {primaryReservation.adults > 1 ? 's' : ''}
                                                    {primaryReservation.children > 0
                                                        ? `, ${primaryReservation.children} child`
                                                        : ''}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Financial Status: Total, Paid, Balance */}
                                        <div className="space-y-2 rounded-2xl border border-border p-4 bg-card">
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                <span>Total Charges:</span>
                                                <span className="font-mono font-medium text-foreground">
                                                    {formatCurrency(totalCharges)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                <span>Total Paid:</span>
                                                <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
                                                    {formatCurrency(totalPaid)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between border-t border-border/80 pt-2 text-sm">
                                                <span className="font-semibold text-foreground">
                                                    Balance Due:
                                                </span>
                                                {isPaid ? (
                                                    <span className="inline-flex items-center gap-1 font-serif text-base font-bold text-emerald-700 dark:text-emerald-400">
                                                        <CheckCircle2
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />{' '}
                                                        Paid in full
                                                    </span>
                                                ) : (
                                                    <div className="text-right">
                                                        <span
                                                            className={`font-serif text-lg font-bold ${
                                                                isOverdueCheckout
                                                                    ? 'text-red-700 dark:text-red-400'
                                                                    : 'text-brand-burgundy dark:text-rose-400'
                                                            }`}
                                                        >
                                                            {formatCurrency(remainingBalance)}
                                                        </span>
                                                        <p className="text-[10px] font-medium text-muted-foreground">
                                                            {isOverdueCheckout
                                                                ? 'Payment overdue'
                                                                : 'Balance due before checkout'}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Contextual Hospitality Alert Message */}
                                        {hasRejectedPayment ? (
                                            <div className="rounded-xl border border-red-300 bg-red-50/90 p-4 text-xs dark:border-red-900/60 dark:bg-red-950/30">
                                                <div className="flex items-start gap-3">
                                                    <AlertCircle
                                                        className="size-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-1">
                                                        <p className="font-bold text-red-900 dark:text-red-200">
                                                            Payment Verification Required
                                                        </p>
                                                        <p className="text-red-700 dark:text-red-300 leading-relaxed">
                                                            Payment reference (
                                                            {rejectedPayment?.reference_number ||
                                                                rejectedPayment?.payment_number}
                                                            ) could not be verified by finance:{' '}
                                                            &ldquo;
                                                            {rejectedPayment?.verification
                                                                ?.rejection_reason ||
                                                                'Reference does not match bank deposit records.'}
                                                            &rdquo;
                                                        </p>
                                                        <p className="text-red-800 dark:text-red-200 font-medium pt-1">
                                                            Your suite is held. Please re-submit the reference number online or settle with the Front Desk.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : isOverdueCheckout ? (
                                            <div className="rounded-xl border border-red-300 bg-red-50/90 dark:border-red-900/60 dark:bg-red-950/40 p-4 text-xs">
                                                <div className="flex items-start gap-3">
                                                    <AlertCircle
                                                        className="size-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-1">
                                                        <p className="font-bold text-red-900 dark:text-red-200">
                                                            Departure Scheduled Date Passed
                                                        </p>
                                                        <p className="text-red-800 dark:text-red-300 leading-relaxed">
                                                            Your scheduled checkout date was{' '}
                                                            <strong>
                                                                {formatDate(primaryReservation.check_out_date)} at 12:00 PM
                                                            </strong>
                                                            . Please proceed to the Front Desk to finalize departure, settle your open folio balance of{' '}
                                                            <strong>{formatCurrency(remainingBalance)}</strong>, or request an extension with hotel management.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : stayPhase === 'in_residence' && !isPaid ? (
                                            <div className="rounded-xl border border-amber-300/80 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/20 p-4 text-xs">
                                                <div className="flex items-start gap-3">
                                                    <DoorOpen
                                                        className="size-5 shrink-0 text-[#8C6D27] dark:text-[#E2C78E] mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-0.5">
                                                        <p className="font-bold text-foreground">
                                                            Currently In Residence · Folio Balance Active
                                                        </p>
                                                        <p className="text-muted-foreground leading-relaxed">
                                                            You have an open folio balance of{' '}
                                                            <strong className="text-foreground">
                                                                {formatCurrency(remainingBalance)}
                                                            </strong>
                                                            . You may settle online anytime or at the Front Desk before checkout. Dial &ldquo;0&rdquo; on your suite phone for in-room dining or assistance.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : stayPhase === 'in_residence' ? (
                                            <div className="rounded-xl border border-[#C8A96B]/50 bg-muted/40 p-4 text-xs">
                                                <div className="flex items-start gap-3">
                                                    <DoorOpen
                                                        className="size-5 shrink-0 text-[#8C6D27] dark:text-[#E2C78E] mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-0.5">
                                                        <p className="font-bold text-foreground">
                                                            In Residence · Folio Settled in Full
                                                        </p>
                                                        <p className="text-muted-foreground leading-relaxed">
                                                            Your folio is settled in full. Enjoy your stay at Grandview! Front Desk and Concierge are on duty 24 hours. Dial &ldquo;0&rdquo; on your suite phone for any assistance.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : stayPhase === 'arriving_today' ? (
                                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-xs text-emerald-900 dark:text-emerald-200">
                                                <div className="flex items-start gap-3">
                                                    <CheckCircle2
                                                        className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-0.5">
                                                        <p className="font-bold text-emerald-950 dark:text-emerald-100">
                                                            Ready for Check-In Today
                                                        </p>
                                                        <p className="text-emerald-800 dark:text-emerald-300 leading-relaxed">
                                                            Reception check-in begins at 2:00 PM. Please present a valid government photo ID at the Front Desk for express keycard pickup.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : stayPhase === 'upcoming_confirmed' ? (
                                            <div className="rounded-xl border border-border bg-muted/40 p-4 text-xs">
                                                <div className="flex items-start gap-3">
                                                    <CheckCircle2
                                                        className="size-5 shrink-0 text-[#8C6D27] dark:text-[#E2C78E] mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-0.5">
                                                        <p className="font-bold text-foreground">
                                                            Reservation Confirmed &amp; Suite Secured
                                                        </p>
                                                        <p className="text-muted-foreground leading-relaxed">
                                                            We look forward to welcoming you on{' '}
                                                            {formatDate(primaryReservation.check_in_date)}. No further action is required prior to your arrival.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : stayPhase === 'pending_approval' ? (
                                            <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 text-xs dark:border-amber-900/60 dark:bg-amber-950/30">
                                                <div className="flex items-start gap-3">
                                                    <Clock
                                                        className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-0.5">
                                                        <p className="font-bold text-amber-900 dark:text-amber-200">
                                                            Booking Request Under Review
                                                        </p>
                                                        <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                                                            Your reservation request has been received and is being prepared by our reservations team. Advance payment or on-arrival settlement accepted.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : stayPhase === 'recent_completed' ? (
                                            <div className="rounded-xl border border-border bg-muted/40 p-4 text-xs">
                                                <div className="flex items-start gap-3">
                                                    <CheckCircle2
                                                        className="size-5 shrink-0 text-[#8C6D27] dark:text-[#E2C78E] mt-0.5"
                                                        aria-hidden="true"
                                                    />
                                                    <div className="space-y-0.5">
                                                        <p className="font-bold text-foreground">
                                                            Stay Completed &amp; Checked Out
                                                        </p>
                                                        <p className="text-muted-foreground leading-relaxed">
                                                            Thank you for staying at Grandview Hotel &amp; Suites. You can view or download your official guest folio and invoice anytime.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : null}
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex flex-col gap-3 sm:flex-row">
                                        <Button
                                            asChild
                                            className="flex-1 bg-brand-burgundy text-white hover:bg-brand-burgundy/90 font-semibold cursor-pointer"
                                        >
                                            <Link
                                                href={CustomerBookingController.show(
                                                    primaryReservation,
                                                )}
                                            >
                                                {hasRejectedPayment
                                                    ? 'Resolve Payment & Details'
                                                    : stayPhase === 'recent_completed'
                                                      ? 'View Folio & Receipt'
                                                      : 'View Stay & Folio Details'}
                                                <ArrowUpRight
                                                    className="ml-2 size-4"
                                                    aria-hidden="true"
                                                />
                                            </Link>
                                        </Button>

                                        {!isPaid && primaryReservation.status !== 'cancelled' && (
                                            <Button
                                                asChild
                                                variant="outline"
                                                className="flex-1 border-[#C8A96B] text-brand-navy dark:text-[#E2C78E] hover:bg-[#C8A96B]/10 font-medium"
                                            >
                                                <Link
                                                    href={CustomerBookingController.show(
                                                        primaryReservation,
                                                    )}
                                                >
                                                    <CreditCard
                                                        className="mr-1.5 size-4"
                                                        aria-hidden="true"
                                                    />
                                                    Settle Balance ({formatCurrency(remainingBalance)})
                                                </Link>
                                            </Button>
                                        )}

                                        <Button
                                            asChild
                                            variant="ghost"
                                            className="flex-1 text-muted-foreground hover:text-foreground"
                                        >
                                            <Link href={CustomerBookingController.reservations()}>
                                                All Bookings
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </section>
                    ) : (
                        /* Empty State: No Stays on Record */
                        <div className="space-y-8">
                            <div className="flex flex-col items-center justify-center rounded-[1.75rem] border border-border bg-card p-10 sm:p-14 text-center shadow-xs">
                                <div className="flex size-14 items-center justify-center rounded-2xl bg-[#C8A96B]/15 text-[#8C6D27] dark:text-[#E2C78E]">
                                    <BedDouble className="size-7" aria-hidden="true" />
                                </div>
                                <h2 className="mt-4 font-serif text-2xl sm:text-3xl font-medium text-foreground">
                                    No Active Stay Right Now
                                </h2>
                                <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
                                    Planning a weekend getaway or executive retreat? Reserve your luxury room at Grandview Hotel &amp; Suites with complimentary breakfast, rooftop pool access, and skyline views.
                                </p>
                                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                                    <Button
                                        asChild
                                        size="lg"
                                        variant="gold"
                                        className="font-semibold"
                                    >
                                        <Link href={CustomerBookingController.create()}>
                                            Reserve a Suite
                                            <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" size="lg" className="border-border">
                                        <Link href={roomsIndex.url()}>
                                            Explore Rooms &amp; Suites
                                        </Link>
                                    </Button>
                                </div>
                            </div>

                            {/* Curated Signature Suites Showcase */}
                            <section aria-labelledby="featured-suites-title" className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C8A96B]">
                                            Featured Accommodations
                                        </p>
                                        <h3
                                            id="featured-suites-title"
                                            className="font-serif text-xl sm:text-2xl font-medium text-foreground"
                                        >
                                            Signature Rooms &amp; Suites
                                        </h3>
                                    </div>
                                    <Button
                                        asChild
                                        variant="ghost"
                                        size="sm"
                                        className="text-xs text-brand-burgundy dark:text-[#E2C78E]"
                                    >
                                        <Link href={roomsIndex.url()}>
                                            View all rooms{' '}
                                            <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                                        </Link>
                                    </Button>
                                </div>

                                <div className="grid gap-5 sm:grid-cols-3">
                                    {[
                                        {
                                            type: 'Deluxe Room',
                                            slug: 'deluxe',
                                            tagline: 'Refined Comfort & King Bed',
                                            capacity: '2 Guests · 1 King Bed',
                                            rate: '₱4,500',
                                            img: '/storage/rooms/room-105.jpg',
                                        },
                                        {
                                            type: 'Executive Suite',
                                            slug: 'suite',
                                            tagline: 'Spacious Lounge & Skyline View',
                                            capacity: '3 Guests · 1 King Bed + Lounge',
                                            rate: '₱7,500',
                                            img: '/storage/rooms/room-201.jpg',
                                        },
                                        {
                                            type: 'Presidential Suite',
                                            slug: 'suite',
                                            tagline: 'Penthouse Terrace & Butler Service',
                                            capacity: '4 Guests · Master Suite',
                                            rate: '₱15,000',
                                            img: '/storage/rooms/room-202.jpg',
                                        },
                                    ].map((suite) => (
                                        <div
                                            key={suite.type}
                                            className="group overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all hover:border-[#C8A96B]/60 hover:shadow-md"
                                        >
                                            <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted/40">
                                                <RoomImage
                                                    src={suite.img}
                                                    alt={suite.type}
                                                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                />
                                                <div className="absolute top-3 right-3 rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                                                    {suite.capacity}
                                                </div>
                                            </div>
                                            <div className="p-4 space-y-2">
                                                <h4 className="font-serif text-lg font-medium text-foreground">
                                                    {suite.type}
                                                </h4>
                                                <p className="text-xs text-muted-foreground">
                                                    {suite.tagline}
                                                </p>
                                                <div className="flex items-center justify-between border-t border-border/80 pt-3 text-xs">
                                                    <div>
                                                        <span className="font-serif text-base font-bold text-foreground">
                                                            {suite.rate}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            {' '}
                                                            / night
                                                        </span>
                                                    </div>
                                                    <Button
                                                        asChild
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 text-xs border-[#C8A96B]/50 hover:bg-[#C8A96B]/15"
                                                    >
                                                        <Link href={CustomerBookingController.create()}>
                                                            Book Suite
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        </div>
                    )}

                    {/* Stay History Section */}
                    <section aria-labelledby="stay-history-heading" className="space-y-4 pt-2">
                        <div className="flex items-center justify-between">
                            <h2
                                id="stay-history-heading"
                                className="font-serif text-xl font-medium text-foreground"
                            >
                                Stay History
                            </h2>
                            {historyReservations.length > 0 && (
                                <Button
                                    asChild
                                    variant="ghost"
                                    size="sm"
                                    className="text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <Link href={CustomerBookingController.reservations()}>
                                        View all ({historyReservations.length}){' '}
                                        <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                                    </Link>
                                </Button>
                            )}
                        </div>

                        {historyReservations.length > 0 ? (
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {historyReservations.map((res) => (
                                    <Link
                                        key={res.id}
                                        href={CustomerBookingController.show(res)}
                                        aria-label={`View details for reservation ${res.reservation_number}`}
                                        className="group rounded-2xl border border-border bg-card p-4 transition-all hover:border-[#C8A96B]/50 hover:bg-muted/20"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="font-mono text-xs font-semibold text-brand-burgundy dark:text-rose-400">
                                                    {res.reservation_number}
                                                </p>
                                                <p className="font-serif text-base font-bold text-foreground group-hover:text-brand-burgundy transition-colors">
                                                    {res.room
                                                        ? `Room ${res.room.room_number}`
                                                        : 'Room Accommodation'}
                                                </p>
                                            </div>
                                            <ReservationStatusBadge status={res.status} />
                                        </div>
                                        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                                            <span>
                                                {formatDateRange(res.check_in_date, res.check_out_date)}
                                            </span>
                                            <span className="font-semibold text-foreground tabular-nums">
                                                {formatCurrency(res.total_amount)}
                                            </span>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-xs text-muted-foreground">
                                Your past completed and cancelled stays will appear here for easy reference and receipts.
                            </div>
                        )}
                    </section>
                </PageShell>
            </>
        );
    }

    const {
        stats,
        roomOverview,
        todayArrivals,
        todayDepartures,
        currentStays,
        recentReservations,
        recentPayments,
        isAccountant,
        userRole,
    } = props;
    const isStaff = userRole !== 'customer';

    const formattedDate = new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    }).format(new Date());

    return (
        <>
            <Head title="Operations Dashboard" />

            <PageShell width="wide" className="space-y-6">
                <Heading
                    eyebrow="Grandview Hotel & Suites"
                    title="Operations Dashboard"
                    description={formattedDate}
                    actions={
                        isStaff ? (
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs font-medium"
                                >
                                    <Link href={roomsIndex.url()}>
                                        <BedDouble className="size-3.5" aria-hidden="true" />
                                        Room Inventory
                                    </Link>
                                </Button>
                                <Button
                                    asChild
                                    size="sm"
                                    className="h-8 bg-brand-burgundy gap-1.5 text-xs font-medium text-white hover:bg-brand-burgundy-hover"
                                >
                                    <Link href={reservationsIndex()}>
                                        View Reservations
                                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                                    </Link>
                                </Button>
                            </div>
                        ) : undefined
                    }
                />

                {/* 1. Executive Property Ledger */}
                <DashboardOperationalLedger
                    stats={stats}
                    roomOverview={roomOverview}
                    isAccountant={isAccountant}
                />

                {/* 2. Today's Live Movements (Arrivals, Stays, Departures) */}
                <DashboardLiveMovements
                    todayArrivals={todayArrivals}
                    currentStays={currentStays}
                    todayDepartures={todayDepartures}
                />

                {/* 3. Recent Booking Records */}
                <DashboardRecentReservations reservations={recentReservations} />

                {/* 4. Recent Transactions Ledger (Staff / Financial View) */}
                {isStaff && props.canViewFinancials !== false && (
                    <DashboardRecentPayments payments={recentPayments} />
                )}
            </PageShell>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: dashboard() }],
};
