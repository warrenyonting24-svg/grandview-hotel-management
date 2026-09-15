import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    BedDouble,
    Clock,
    LogIn,
    LogOut,
} from 'lucide-react';
import {
    index as paymentsIndex,
    show as paymentShow,
} from '@/actions/App/Http/Controllers/PaymentController';
import {
    index as reservationsIndex,
    show as reservationShow,
} from '@/actions/App/Http/Controllers/ReservationController';
import { index as roomsIndex } from '@/actions/App/Http/Controllers/RoomController';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import PaymentStatusBadge from '@/components/payment-status-badge';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { EmptyState } from '@/components/empty-state';
import Heading from '@/components/heading';
import RoomImage from '@/components/room-image';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/page-shell';
import { dashboard } from '@/routes';
import { formatCurrency, formatDateRange, titleize } from '@/lib/format';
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
};

type CustomerDashboardProps = {
    isCustomer: true;
    isAccountant: false;
    userRole: string | null;
    showAdministrativeData: false;
    customerName: string;
    primaryReservation: Reservation | null;
    recentReservations: Reservation[];
};

type Props = StaffDashboardProps | CustomerDashboardProps;

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr.slice(0, 10) + 'T00:00:00').toLocaleDateString(
        'en-US',
        {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        },
    );
};

const formatShortDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr.slice(0, 10) + 'T00:00:00').toLocaleDateString(
        'en-US',
        {
            month: 'short',
            day: 'numeric',
        },
    );
};

const formatMethod = (method: string) =>
    method.replace('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

function TableEmptyState({
    message,
    hint,
}: {
    message: string;
    hint?: string;
}) {
    return (
        <div className="border-border bg-card flex flex-col items-center justify-center border-y px-4 py-10 text-center sm:py-12">
            <div className="border-border bg-secondary text-muted-foreground flex size-9 items-center justify-center rounded-full border">
                <Clock className="size-4" aria-hidden="true" />
            </div>
            <p className="text-foreground mt-3 text-sm font-medium">
                {message}
            </p>
            {hint && (
                <p className="text-muted-foreground mt-1 text-xs">{hint}</p>
            )}
        </div>
    );
}

export default function Dashboard(props: Props) {
    if (props.isCustomer) {
        const { customerName, primaryReservation, recentReservations } = props;
        const firstName = customerName.trim().split(/\s+/)[0] || customerName;
        const historyReservations = recentReservations.filter(
            (reservation) => reservation.id !== primaryReservation?.id,
        );

        return (
            <>
                <Head title="My Stay" />
                <PageShell className="max-w-6xl">
                    <header className="relative overflow-hidden rounded-[1.75rem] border border-[#D9C9A8]/60 bg-brand-navy text-white shadow-[0_18px_45px_rgba(15,28,46,0.12)]">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(200,169,107,0.18),_transparent_38%)]" />
                        <div className="relative z-10 flex flex-col gap-8 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
                            <div className="max-w-2xl">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-gold">
                                    Grandview Hotel &amp; Suites
                                </p>
                                <h1 className="mt-3 font-serif text-3xl font-medium tracking-tight sm:text-4xl lg:text-5xl">
                                    Welcome back, {firstName}
                                </h1>
                                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#E4D9CC]">
                                    Your stay details, upcoming plans, and room reservations are all here.
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-3">
                                <Button asChild variant="default">
                                    <Link href={CustomerBookingController.create()}>
                                        Book a room
                                        <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </header>

                    {primaryReservation ? (
                        <section className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_10px_30px_rgba(15,28,46,0.04)]">
                            <div className="grid md:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
                                <div className="min-h-[18rem] md:min-h-full">
                                    <RoomImage
                                        src={primaryReservation.room?.image_url}
                                        alt={`Room ${primaryReservation.room?.room_number ?? ''}`}
                                        className="h-full min-h-[18rem] w-full md:min-h-[27rem]"
                                        interactive
                                    />
                                </div>

                                <div className="flex flex-col justify-between gap-6 p-5 sm:p-6 lg:p-8">
                                    <div className="space-y-5">
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                                            <div>
                                                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-burgundy">
                                                    Current stay
                                                </p>
                                                <p className="mt-2 font-mono text-xs text-muted-foreground">
                                                    {primaryReservation.reservation_number}
                                                </p>
                                            </div>
                                            <ReservationStatusBadge status={primaryReservation.status} />
                                        </div>

                                        <div>
                                            <h2 className="font-serif text-2xl font-medium text-foreground sm:text-3xl">
                                                {primaryReservation.room
                                                    ? titleize(primaryReservation.room.room_type)
                                                    : 'Grandview room'}
                                            </h2>
                                            {primaryReservation.room && (
                                                <p className="mt-2 text-sm text-muted-foreground">
                                                    Room {primaryReservation.room.room_number} · Floor {primaryReservation.room.floor}
                                                </p>
                                            )}
                                        </div>

                                        <dl className="grid gap-3 border-y border-border py-5 sm:grid-cols-3">
                                            <div>
                                                <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                    Check-in
                                                </dt>
                                                <dd className="mt-2 font-medium text-foreground">
                                                    {formatDate(primaryReservation.check_in_date)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                    Check-out
                                                </dt>
                                                <dd className="mt-2 font-medium text-foreground">
                                                    {formatDate(primaryReservation.check_out_date)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                    Stay
                                                </dt>
                                                <dd className="mt-2 font-medium text-foreground">
                                                    {primaryReservation.number_of_nights}{' '}
                                                    {primaryReservation.number_of_nights === 1 ? 'night' : 'nights'}
                                                </dd>
                                            </div>
                                        </dl>

                                        <div className="rounded-2xl border border-[#E3D7BE] bg-[#F8F3E8] p-4">
                                            <div className="flex items-center justify-between gap-3 text-sm">
                                                <span className="text-muted-foreground">Balance due</span>
                                                <span className="font-serif text-xl text-brand-burgundy">
                                                    {formatCurrency(primaryReservation.remaining_balance)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-3 sm:flex-row">
                                        <Button asChild className="flex-1">
                                            <Link href={CustomerBookingController.show(primaryReservation)}>
                                                View reservation
                                                <ArrowUpRight className="ml-2 size-4" aria-hidden="true" />
                                            </Link>
                                        </Button>
                                        <Button asChild variant="outline" className="flex-1">
                                            <Link href={CustomerBookingController.create()}>
                                                Book again
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </section>
                    ) : (
                        <section className="rounded-[1.75rem] border border-border bg-card p-5 shadow-[0_10px_30px_rgba(15,28,46,0.04)] sm:p-8">
                            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                                <div className="max-w-xl">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-burgundy">
                                        Your next stay
                                    </p>
                                    <h2 className="mt-2 font-serif text-2xl text-foreground sm:text-3xl">
                                        {recentReservations.length > 0 ? 'No upcoming stay' : 'Your next stay starts here.'}
                                    </h2>
                                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                        {recentReservations.length > 0
                                            ? 'Choose a room and make your next visit to Grandview Hotel & Suites.'
                                            : 'Choose your dates and find a room that feels like yours.'}
                                    </p>
                                </div>

                                <Button asChild>
                                    <Link href={CustomerBookingController.create()}>
                                        Book a room
                                        <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                                    </Link>
                                </Button>
                            </div>
                        </section>
                    )}

                    <nav className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-brand-ivory-deep/60 p-3 text-sm sm:gap-3">
                        <Link
                            className="inline-flex items-center rounded-xl px-3 py-2 font-medium text-foreground transition-colors hover:bg-white hover:text-brand-burgundy"
                            href={CustomerBookingController.create()}
                        >
                            Book a room
                            <ArrowRight className="ml-1.5 size-3.5" aria-hidden="true" />
                        </Link>
                        <Link
                            className="inline-flex items-center rounded-xl px-3 py-2 font-medium text-foreground transition-colors hover:bg-white hover:text-brand-burgundy"
                            href={CustomerBookingController.reservations()}
                        >
                            My reservations
                            <ArrowRight className="ml-1.5 size-3.5" aria-hidden="true" />
                        </Link>
                    </nav>

                    <section className="space-y-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-burgundy">
                                    Your stays
                                </p>
                                <h2 className="mt-1 font-serif text-2xl font-medium text-foreground">
                                    Recent reservations
                                </h2>
                            </div>

                            <Button variant="ghost" size="sm" asChild className="text-xs">
                                <Link href={CustomerBookingController.reservations()}>
                                    View all
                                    <ArrowUpRight className="ml-1 size-3.5" aria-hidden="true" />
                                </Link>
                            </Button>
                        </div>

                        {historyReservations.length > 0 ? (
                            <div className="space-y-3">
                                {historyReservations.map((reservation) => (
                                    <Link
                                        key={reservation.id}
                                        href={CustomerBookingController.show(reservation)}
                                        className="block rounded-2xl border border-border bg-card p-4 transition-colors hover:border-brand-burgundy/30 hover:bg-brand-ivory-deep/60 sm:p-5"
                                    >
                                        <div className="grid gap-3 sm:grid-cols-[1.1fr_1fr_auto_auto] sm:items-center">
                                            <div className="min-w-0">
                                                <p className="font-mono text-xs font-medium text-foreground">
                                                    {reservation.reservation_number}
                                                </p>
                                                <p className="mt-1 text-sm text-muted-foreground">
                                                    {reservation.room
                                                        ? `Room ${reservation.room.room_number} · ${titleize(reservation.room.room_type)}`
                                                        : 'Room details unavailable'}
                                                </p>
                                            </div>
                                            <p className="text-sm text-muted-foreground">
                                                {formatDateRange(
                                                    reservation.check_in_date,
                                                    reservation.check_out_date,
                                                )}
                                            </p>
                                            <div className="justify-self-start sm:justify-self-center">
                                                <ReservationStatusBadge status={reservation.status} />
                                            </div>
                                            <p className="text-sm font-medium text-foreground tabular-nums sm:text-right">
                                                {formatCurrency(reservation.total_amount)}
                                            </p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-border bg-brand-ivory-deep/40 px-4 py-8 text-center text-sm text-muted-foreground">
                                Your completed and cancelled stays will appear here.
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
    const isStaff =
        userRole === 'super_admin' ||
        userRole === 'admin' ||
        userRole === 'front_desk';

    // ──────────────────────────────────────────────
    // Staff & Management Dashboard View
    // ──────────────────────────────────────────────
    const totalActiveRooms =
        roomOverview.available +
        roomOverview.occupied +
        roomOverview.maintenance;
    const availablePercent =
        totalActiveRooms > 0
            ? Math.round((roomOverview.available / totalActiveRooms) * 100)
            : 0;
    const occupiedPercent =
        totalActiveRooms > 0
            ? Math.round((roomOverview.occupied / totalActiveRooms) * 100)
            : 0;
    const maintenancePercent =
        totalActiveRooms > 0
            ? Math.round((roomOverview.maintenance / totalActiveRooms) * 100)
            : 0;

    return (
        <>
            <Head title="Dashboard" />
            <div className="mx-auto w-full max-w-[1440px] space-y-8 p-4 sm:p-6 lg:space-y-10 lg:p-8">
                <header className="relative overflow-hidden rounded-[1.25rem] bg-brand-navy px-5 py-7 text-white shadow-[0_12px_30px_rgba(15,28,46,0.12)] sm:px-8 sm:py-9 lg:px-10">
                    <div className="relative z-10 flex flex-col justify-between gap-7 sm:flex-row sm:items-end">
                        <div className="max-w-2xl">
                            <p className="text-brand-gold text-[10px] font-semibold tracking-[0.26em] uppercase">
                                Grandview Hotel &amp; Suites · Front Office
                            </p>
                            <h1 className="mt-3 font-serif text-3xl font-medium tracking-tight text-white sm:text-4xl lg:text-5xl">
                                Today&apos;s Operations
                            </h1>
                            <p className="mt-2 max-w-xl text-sm leading-relaxed text-brand-stone/80">
                                A clear view of the property, the people arriving,
                                and the guests already in residence.
                            </p>
                        </div>
                        {isStaff && (
                            <div className="flex flex-wrap items-center gap-2.5">
                                <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="h-10 border-white/20 bg-transparent px-4 text-xs font-medium text-white hover:bg-white/10 hover:text-white"
                                >
                                    <Link href={roomsIndex.url()}>
                                        <BedDouble className="mr-1.5 size-3.5" aria-hidden="true" />
                                        Room Inventory
                                    </Link>
                                </Button>
                                <Button
                                    asChild
                                    size="sm"
                                    className="h-10 bg-brand-burgundy px-4 text-xs font-medium text-white shadow-none hover:bg-brand-burgundy-hover"
                                >
                                    <Link href={reservationsIndex()}>
                                        View Reservations
                                        <ArrowUpRight className="ml-1.5 size-3.5" aria-hidden="true" />
                                    </Link>
                                </Button>
                            </div>
                        )}
                    </div>
                </header>

                <section aria-label="Today's Operations" className="space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
                        <div>
                            <p className="text-brand-burgundy text-[10px] font-semibold tracking-[0.2em] uppercase">
                                Today&apos;s Operations
                            </p>
                            <h2 className="text-foreground font-serif text-2xl font-medium tracking-tight sm:text-3xl">
                                The day at a glance
                            </h2>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span>Arrivals <strong className="text-foreground">{stats.today_arrivals_count}</strong></span>
                            <span>Departures <strong className="text-foreground">{stats.today_departures_count}</strong></span>
                            <span>Staying <strong className="text-foreground">{stats.current_stays_count}</strong></span>
                        </div>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
                        {[
                            { title: "Today's Arrivals", icon: LogIn, rows: todayArrivals, empty: 'No arrivals scheduled today.' },
                            { title: 'Currently Staying', icon: BedDouble, rows: currentStays, empty: 'No guests are currently staying.' },
                            { title: "Today's Departures", icon: LogOut, rows: todayDepartures, empty: 'No departures scheduled today.' },
                        ].map(({ title, icon: Icon, rows, empty }) => (
                            <section key={title} aria-label={title} className="border-border bg-card overflow-hidden rounded-lg border shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                                <div className="border-border flex items-center gap-2 border-b bg-brand-ivory-deep/40 px-4 py-4 sm:px-5">
                                    <Icon className="text-brand-burgundy size-4" aria-hidden="true" />
                                    <h3 className="text-foreground font-serif text-lg font-medium">{title}</h3>
                                    <span className="text-muted-foreground ml-auto font-mono text-xs">{rows.length}</span>
                                </div>
                                {rows.length === 0 ? (
                                    <p className="text-muted-foreground px-4 py-8 text-sm">{empty}</p>
                                ) : (
                                    <div className="divide-border divide-y">
                                        {rows.map((reservation) => (
                                            <Link
                                                key={reservation.id}
                                                href={reservationShow(reservation)}
                                                className="hover:bg-secondary/50 block px-4 py-3.5 transition-colors sm:px-5"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div>
                                                        <p className="text-foreground font-medium">
                                                            Room {reservation.room?.room_number ?? '—'}
                                                        </p>
                                                        <p className="text-muted-foreground text-sm">
                                                            {reservation.guest ? `${reservation.guest.first_name} ${reservation.guest.last_name}` : 'Guest unavailable'}
                                                        </p>
                                                    </div>
                                                    <ReservationStatusBadge status={reservation.status} />
                                                </div>
                                                <div className="text-muted-foreground mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                                                    <span className="font-mono">{reservation.reservation_number}</span>
                                                    <span>{formatShortDate(reservation.check_in_date)} → {formatShortDate(reservation.check_out_date)}</span>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </section>
                        ))}
                    </div>
                </section>

                {/* Operational Summary (Quiet Hotel Ledger Grid) */}
                <section aria-label="Operational Summary">
                    <div className="divide-border border-border bg-card grid grid-cols-2 divide-y overflow-hidden rounded-lg border shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                        {isAccountant ? (
                            <>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Today&apos;s Payments
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {formatCurrency(
                                            stats.today_payments_total,
                                        )}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Payments collected today
                                    </p>
                                </div>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Total Rooms
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {stats.total_rooms}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Property room inventory
                                    </p>
                                </div>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Available Rooms
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {stats.available_rooms}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Ready for occupancy
                                    </p>
                                </div>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Occupied Rooms
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {stats.occupied_rooms}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        In-house guests
                                    </p>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Today&apos;s Arrivals
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {stats.today_arrivals_count}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Scheduled check-ins
                                    </p>
                                </div>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Today&apos;s Departures
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {stats.today_departures_count}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Expected check-outs
                                    </p>
                                </div>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Available Rooms
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {stats.available_rooms}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Ready for occupancy
                                    </p>
                                </div>
                                <div className="p-4 sm:p-5">
                                    <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                        Occupied Rooms
                                    </span>
                                    <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums sm:text-3xl">
                                        {stats.occupied_rooms}
                                    </p>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        In-house guests
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </section>

                {/* Room Inventory & Property Status */}
                <section
                    aria-label="Room Inventory Status"
                    className="space-y-4"
                >
                    <div className="border-border flex flex-col justify-between gap-1 border-b pb-3 sm:flex-row sm:items-baseline">
                        <div>
                            <p className="text-brand-burgundy text-[10px] font-semibold tracking-[0.2em] uppercase">
                                Property Status
                            </p>
                            <h2 className="text-foreground font-serif text-2xl font-medium tracking-tight">
                                Room Inventory
                            </h2>
                        </div>
                        <div className="text-muted-foreground flex items-center gap-4 text-xs">
                            <span>
                                {roomOverview.total} total rooms in inventory
                            </span>
                            <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="text-muted-foreground hover:text-brand-burgundy h-auto p-0 text-xs"
                            >
                                <Link href={roomsIndex.url()}>
                                    Manage rooms
                                    <ArrowUpRight
                                        className="ml-1 size-3.5"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </Button>
                        </div>
                    </div>

                    {/* Architectural Distribution Line */}
                    <div
                        className="bg-secondary flex h-2 w-full overflow-hidden"
                        role="progressbar"
                        aria-label="Room inventory breakdown"
                        aria-valuenow={occupiedPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                    >
                        <div
                            style={{ width: `${occupiedPercent}%` }}
                            className="bg-brand-navy transition-all duration-300"
                            title={`Occupied: ${roomOverview.occupied}`}
                        />
                        <div
                            style={{ width: `${availablePercent}%` }}
                            className="bg-brand-success transition-all duration-300"
                            title={`Available: ${roomOverview.available}`}
                        />
                        <div
                            style={{ width: `${maintenancePercent}%` }}
                            className="bg-brand-warning transition-all duration-300"
                            title={`Maintenance: ${roomOverview.maintenance}`}
                        />
                    </div>

                    {/* Status Grid Breakdown */}
                    <div className="divide-border border-border bg-card grid grid-cols-2 divide-y overflow-hidden rounded-lg border sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:grid-cols-6">
                        <div className="p-4 sm:p-5">
                            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
                                <span
                                    className="bg-brand-success size-2 rounded-full"
                                    aria-hidden="true"
                                />
                                <span>Available</span>
                            </div>
                            <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums">
                                {roomOverview.available}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                                {availablePercent}% of inventory
                            </p>
                        </div>

                        <div className="p-4 sm:p-5">
                            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
                                <span className="bg-brand-burgundy size-2 rounded-full" aria-hidden="true" />
                                <span>Reserved</span>
                            </div>
                            <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums">{roomOverview.reserved}</p>
                            <p className="text-muted-foreground mt-0.5 text-xs">Future room commitments</p>
                        </div>

                        <div className="p-4 sm:p-5">
                            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
                                <span className="bg-muted-foreground size-2 rounded-full" aria-hidden="true" />
                                <span>Cleaning</span>
                            </div>
                            <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums">{roomOverview.cleaning}</p>
                            <p className="text-muted-foreground mt-0.5 text-xs">Awaiting service</p>
                        </div>

                        <div className="p-4 sm:p-5">
                            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
                                <span
                                    className="bg-brand-navy size-2 rounded-full"
                                    aria-hidden="true"
                                />
                                <span>Occupied</span>
                            </div>
                            <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums">
                                {roomOverview.occupied}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                                {occupiedPercent}% current occupancy
                            </p>
                        </div>

                        <div className="p-4 sm:p-5">
                            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
                                <span
                                    className="bg-brand-warning size-2 rounded-full"
                                    aria-hidden="true"
                                />
                                <span>Maintenance</span>
                            </div>
                            <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums">
                                {roomOverview.maintenance}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                                {roomOverview.maintenance > 0
                                    ? 'Out of service'
                                    : 'All rooms in service'}
                            </p>
                        </div>

                        <div className="p-4 sm:p-5">
                            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
                                <span
                                    className="bg-brand-subtle size-2 rounded-full"
                                    aria-hidden="true"
                                />
                                <span>Inactive</span>
                            </div>
                            <p className="text-foreground mt-2 font-serif text-2xl font-normal tabular-nums">
                                {roomOverview.inactive}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                                Decommissioned
                            </p>
                        </div>
                    </div>
                </section>

                {false && <>
                {/* Today's Movements: Arrivals & Departures Side-by-Side */}
                <div className="grid gap-8 lg:grid-cols-2">
                    {/* Arrivals */}
                    <section
                        aria-label="Today's Arrivals"
                        className="space-y-3"
                    >
                        <div className="border-border flex items-baseline justify-between border-b pb-3">
                            <div className="flex items-center gap-2.5">
                                <LogIn
                                    className="text-brand-burgundy size-4"
                                    aria-hidden="true"
                                />
                                <h2 className="text-foreground font-serif text-xl font-medium">
                                    Today&apos;s Arrivals
                                </h2>
                                <span className="bg-brand-burgundy/10 text-brand-burgundy rounded px-2 py-0.5 font-mono text-xs font-medium">
                                    {todayArrivals.length}
                                </span>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="text-muted-foreground hover:text-brand-burgundy h-auto p-0 text-xs"
                            >
                                <Link href={reservationsIndex.url()}>
                                    All Reservations
                                    <ArrowUpRight
                                        className="ml-1 size-3.5"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </Button>
                        </div>

                        {todayArrivals.length === 0 ? (
                            <TableEmptyState
                                message="No arrivals scheduled for today."
                                hint="Confirmed bookings arriving today will appear here."
                            />
                        ) : (
                            <div className="border-border bg-card overflow-x-auto rounded-2xl border shadow-[0_4px_20px_rgba(15,28,46,0.03)]">
                                <table className="w-full min-w-[500px] border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-border bg-secondary text-muted-foreground border-b text-[10px] font-semibold tracking-[0.18em] uppercase">
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Guest &amp; Reference
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Room
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Stay Period
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5 text-right"
                                            >
                                                Status
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-border/60 divide-y">
                                        {todayArrivals.map((res) => (
                                            <tr
                                                key={res.id}
                                                className="hover:bg-secondary/60 transition-colors"
                                            >
                                                <td className="px-3.5 py-3">
                                                    <Link
                                                        href={reservationShow(
                                                            res,
                                                        )}
                                                        className="text-foreground hover:text-brand-burgundy font-medium hover:underline"
                                                    >
                                                        {res.guest
                                                            ? `${res.guest.first_name} ${res.guest.last_name}`
                                                            : '—'}
                                                    </Link>
                                                    <div className="text-muted-foreground font-mono text-[11px]">
                                                        {res.reservation_number}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-3">
                                                    <span className="text-foreground text-xs font-medium">
                                                        Room{' '}
                                                        {res.room
                                                            ?.room_number ??
                                                            '—'}
                                                    </span>
                                                </td>
                                                <td className="text-muted-foreground px-3.5 py-3 text-xs">
                                                    {formatShortDate(
                                                        res.check_in_date,
                                                    )}{' '}
                                                    →{' '}
                                                    {formatShortDate(
                                                        res.check_out_date,
                                                    )}
                                                </td>
                                                <td className="px-3.5 py-3 text-right">
                                                    <ReservationStatusBadge
                                                        status={res.status}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {/* Departures */}
                    <section
                        aria-label="Today's Departures"
                        className="space-y-3"
                    >
                        <div className="border-border flex items-baseline justify-between border-b pb-3">
                            <div className="flex items-center gap-2.5">
                                <LogOut
                                    className="text-muted-foreground size-4"
                                    aria-hidden="true"
                                />
                                <h2 className="text-foreground font-serif text-xl font-medium">
                                    Today&apos;s Departures
                                </h2>
                                <span className="bg-secondary text-foreground rounded px-2 py-0.5 font-mono text-xs font-medium">
                                    {todayDepartures.length}
                                </span>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="text-muted-foreground hover:text-brand-burgundy h-auto p-0 text-xs"
                            >
                                <Link href={reservationsIndex.url()}>
                                    All Reservations
                                    <ArrowUpRight
                                        className="ml-1 size-3.5"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </Button>
                        </div>

                        {todayDepartures.length === 0 ? (
                            <TableEmptyState
                                message="No departures scheduled for today."
                                hint="In-house guests scheduled to depart today will appear here."
                            />
                        ) : (
                            <div className="border-border bg-card overflow-x-auto rounded-2xl border shadow-[0_4px_20px_rgba(15,28,46,0.03)]">
                                <table className="w-full min-w-[500px] border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-border bg-secondary text-muted-foreground border-b text-[10px] font-semibold tracking-[0.18em] uppercase">
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Guest &amp; Reference
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Room
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Departure Date
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5 text-right"
                                            >
                                                Status
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-border/60 divide-y">
                                        {todayDepartures.map((res) => (
                                            <tr
                                                key={res.id}
                                                className="hover:bg-secondary/60 transition-colors"
                                            >
                                                <td className="px-3.5 py-3">
                                                    <Link
                                                        href={reservationShow(
                                                            res,
                                                        )}
                                                        className="text-foreground hover:text-brand-burgundy font-medium hover:underline"
                                                    >
                                                        {res.guest
                                                            ? `${res.guest.first_name} ${res.guest.last_name}`
                                                            : '—'}
                                                    </Link>
                                                    <div className="text-muted-foreground font-mono text-[11px]">
                                                        {res.reservation_number}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-3">
                                                    <span className="text-foreground text-xs font-medium">
                                                        Room{' '}
                                                        {res.room
                                                            ?.room_number ??
                                                            '—'}
                                                    </span>
                                                </td>
                                                <td className="text-muted-foreground px-3.5 py-3 text-xs">
                                                    {formatDate(
                                                        res.check_out_date,
                                                    )}
                                                </td>
                                                <td className="px-3.5 py-3 text-right">
                                                    <ReservationStatusBadge
                                                        status={res.status}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
                </>}

                {/* Recent Reservations Table */}
                <section aria-label="Recent Reservations" className="space-y-3">
                    <div className="border-border flex items-baseline justify-between border-b pb-3">
                        <div>
                            <p className="text-brand-burgundy text-[10px] font-semibold tracking-[0.2em] uppercase">
                                Booking Records
                            </p>
                            <h2 className="text-foreground font-serif text-2xl font-medium tracking-tight">
                                Recent Reservations
                            </h2>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            asChild
                            className="text-muted-foreground hover:text-brand-burgundy h-auto p-0 text-xs"
                        >
                            <Link href={reservationsIndex.url()}>
                                View all reservations
                                <ArrowUpRight
                                    className="ml-1 size-3.5"
                                    aria-hidden="true"
                                />
                            </Link>
                        </Button>
                    </div>

                    {recentReservations.length === 0 ? (
                        <TableEmptyState message="No reservations recorded yet." />
                    ) : (
                        <div className="border-border bg-card overflow-x-auto rounded-2xl border shadow-[0_4px_20px_rgba(15,28,46,0.03)]">
                            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                                <thead>
                                    <tr className="border-border bg-secondary text-muted-foreground border-b text-[10px] font-semibold tracking-[0.18em] uppercase">
                                        <th
                                            scope="col"
                                            className="px-3.5 py-2.5"
                                        >
                                            Reservation #
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3.5 py-2.5"
                                        >
                                            Guest
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3.5 py-2.5"
                                        >
                                            Room
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3.5 py-2.5"
                                        >
                                            Stay Period
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3.5 py-2.5"
                                        >
                                            Status
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3.5 py-2.5 text-right"
                                        >
                                            Total Amount
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-border/60 divide-y">
                                    {recentReservations.map((res) => (
                                        <tr
                                            key={res.id}
                                            className="hover:bg-secondary/60 transition-colors"
                                        >
                                            <td className="px-3.5 py-3">
                                                <Link
                                                    href={reservationShow(res)}
                                                    className="text-foreground hover:text-brand-burgundy font-mono text-xs font-medium hover:underline"
                                                >
                                                    {res.reservation_number}
                                                </Link>
                                            </td>
                                            <td className="text-foreground px-3.5 py-3 font-medium">
                                                {res.guest
                                                    ? `${res.guest.first_name} ${res.guest.last_name}`
                                                    : '—'}
                                            </td>
                                            <td className="text-muted-foreground px-3.5 py-3 text-xs">
                                                Room{' '}
                                                {res.room?.room_number ?? '—'}
                                            </td>
                                            <td className="text-muted-foreground px-3.5 py-3 text-xs">
                                                {formatShortDate(
                                                    res.check_in_date,
                                                )}{' '}
                                                –{' '}
                                                {formatShortDate(
                                                    res.check_out_date,
                                                )}
                                            </td>
                                            <td className="px-3.5 py-3">
                                                <ReservationStatusBadge
                                                    status={res.status}
                                                />
                                            </td>
                                            <td className="text-foreground px-3.5 py-3 text-right font-medium tabular-nums">
                                                {formatCurrency(
                                                    res.total_amount,
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                {/* Recent Payments Table (Staff / Admin View) */}
                {isStaff && (
                    <section aria-label="Recent Payments" className="space-y-3">
                        <div className="border-border flex items-baseline justify-between border-b pb-3">
                            <div>
                                <p className="text-brand-burgundy text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Financial Records
                                </p>
                                <h2 className="text-foreground font-serif text-2xl font-medium tracking-tight">
                                    Recent Transactions
                                </h2>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="text-muted-foreground hover:text-brand-burgundy h-auto p-0 text-xs"
                            >
                                <Link href={paymentsIndex.url()}>
                                    View all payments
                                    <ArrowUpRight
                                        className="ml-1 size-3.5"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </Button>
                        </div>

                        {recentPayments.length === 0 ? (
                            <TableEmptyState message="No payments recorded yet." />
                        ) : (
                            <div className="border-border bg-card overflow-x-auto rounded-2xl border shadow-[0_4px_20px_rgba(15,28,46,0.03)]">
                                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-border bg-secondary text-muted-foreground border-b text-[10px] font-semibold tracking-[0.18em] uppercase">
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Receipt #
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Guest
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Method
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5"
                                            >
                                                Status
                                            </th>
                                            <th
                                                scope="col"
                                                className="px-3.5 py-2.5 text-right"
                                            >
                                                Amount
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-border/60 divide-y">
                                        {recentPayments.map((payment) => (
                                            <tr
                                                key={payment.id}
                                                className="hover:bg-secondary/60 transition-colors"
                                            >
                                                <td className="px-3.5 py-3">
                                                    <Link
                                                        href={paymentShow(
                                                            payment,
                                                        )}
                                                        className="text-foreground hover:text-brand-burgundy font-mono text-xs font-medium hover:underline"
                                                    >
                                                        {payment.payment_number}
                                                    </Link>
                                                </td>
                                                <td className="text-foreground px-3.5 py-3 font-medium">
                                                    {payment.reservation?.guest
                                                        ? `${payment.reservation.guest.first_name} ${payment.reservation.guest.last_name}`
                                                        : '—'}
                                                </td>
                                                <td className="text-muted-foreground px-3.5 py-3 text-xs">
                                                    {formatMethod(
                                                        payment.payment_method,
                                                    )}
                                                </td>
                                                <td className="px-3.5 py-3">
                                                    <PaymentStatusBadge
                                                        status={payment.status}
                                                    />
                                                </td>
                                                <td className="text-foreground px-3.5 py-3 text-right font-medium tabular-nums">
                                                    {formatCurrency(
                                                        payment.amount,
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: dashboard() }],
};
