import { Head, Link } from '@inertiajs/react';
import { BedDouble, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import AppLayout from '@/layouts/app-layout';
import { formatCurrency, formatDate } from '@/lib/format';
import type { BreadcrumbItem, ReservationStatus } from '@/types';

type BookingSummary = {
    id: number;
    reservation_number: string;
    check_in_date: string;
    check_out_date: string;
    number_of_nights: number;
    status: ReservationStatus;
    total_amount: string | number;
    total_paid: number;
    remaining_balance: number;
    payment_status: string;
    room?: {
        room_number: string;
        room_type?: { name: string } | null;
    } | null;
};

type Props = {
    customerName: string;
    primaryReservation: BookingSummary | null;
    recentReservations: BookingSummary[];
    counts: {
        total: number;
        pending: number;
        confirmed: number;
        completed: number;
    };
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'My Account', href: '/account' },
];

export default function CustomerDashboard({
    customerName,
    primaryReservation,
    recentReservations,
    counts,
}: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Account — Grandview Hotel & Suites" />

            <div className="mx-auto max-w-6xl space-y-8 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7D1838] dark:text-[#C8A96B]">
                            Guest Portal
                        </p>
                        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight">
                            Welcome back, {customerName}
                        </h1>
                    </div>
                    <Link
                        href="/availability"
                        className="rounded-md bg-[#7D1838] px-4 py-2 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                    >
                        Book a Room
                    </Link>
                </div>

                {/* Summary Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-border bg-card p-5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Total Bookings</span>
                            <CalendarClock className="size-4" />
                        </div>
                        <p className="mt-2 text-2xl font-semibold">{counts.total}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Pending Verification</span>
                            <Clock className="size-4 text-amber-500" />
                        </div>
                        <p className="mt-2 text-2xl font-semibold">{counts.pending}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Confirmed</span>
                            <CheckCircle2 className="size-4 text-emerald-600" />
                        </div>
                        <p className="mt-2 text-2xl font-semibold">{counts.confirmed}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Completed</span>
                            <BedDouble className="size-4" />
                        </div>
                        <p className="mt-2 text-2xl font-semibold">{counts.completed}</p>
                    </div>
                </div>

                {/* Primary / Upcoming Reservation */}
                {primaryReservation ? (
                    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                    Upcoming Reservation
                                </p>
                                <div className="mt-1 flex items-center gap-3">
                                    <h2 className="font-serif text-2xl font-semibold">
                                        {primaryReservation.reservation_number}
                                    </h2>
                                    <ReservationStatusBadge status={primaryReservation.status} dot />
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {primaryReservation.room?.room_type?.name || 'Room'} · Room {primaryReservation.room?.room_number} ·{' '}
                                    {formatDate(primaryReservation.check_in_date)} → {formatDate(primaryReservation.check_out_date)} ({primaryReservation.number_of_nights} night(s))
                                </p>
                            </div>
                            <Link
                                href={`/account/reservations/${primaryReservation.id}`}
                                className="rounded-md bg-[#7D1838] px-4 py-2 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                            >
                                View Booking &amp; Payment
                            </Link>
                        </div>

                        <div className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-3 text-sm">
                            <div>
                                <span className="text-muted-foreground">Total Cost:</span>{' '}
                                <span className="font-semibold">{formatCurrency(primaryReservation.total_amount)}</span>
                            </div>
                            <div>
                                <span className="text-muted-foreground">Verified Paid:</span>{' '}
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                    {formatCurrency(primaryReservation.total_paid)}
                                </span>
                            </div>
                            <div>
                                <span className="text-muted-foreground">Remaining Balance:</span>{' '}
                                <span className="font-semibold">{formatCurrency(primaryReservation.remaining_balance)}</span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-xl border border-dashed border-border p-8 text-center">
                        <p className="font-serif text-xl font-medium">No active or upcoming reservations</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Search available dates to plan your next stay at Grandview Hotel &amp; Suites.
                        </p>
                        <Link
                            href="/availability"
                            className="mt-4 inline-block rounded-md bg-[#7D1838] px-4 py-2 text-sm font-medium text-white dark:bg-[#C8A96B] dark:text-stone-950"
                        >
                            Search Available Rooms
                        </Link>
                    </div>
                )}

                {/* Recent Reservations */}
                <div className="rounded-xl border border-border bg-card">
                    <div className="flex items-center justify-between border-b border-border px-6 py-4">
                        <h3 className="font-serif text-lg font-semibold">Recent Reservations</h3>
                        <Link href="/account/reservations" className="text-sm font-medium text-[#7D1838] hover:underline dark:text-[#C8A96B]">
                            View all
                        </Link>
                    </div>
                    {recentReservations.length === 0 ? (
                        <p className="p-6 text-sm text-muted-foreground">You have not made any reservations yet.</p>
                    ) : (
                        <div className="divide-y divide-border">
                            {recentReservations.map((res) => (
                                <Link
                                    key={res.id}
                                    href={`/account/reservations/${res.id}`}
                                    className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition hover:bg-muted/40"
                                >
                                    <div>
                                        <div className="flex items-center gap-2.5">
                                            <span className="font-medium">{res.reservation_number}</span>
                                            <ReservationStatusBadge status={res.status} />
                                        </div>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {res.room?.room_type?.name || 'Room'} #{res.room?.room_number} · {formatDate(res.check_in_date)} – {formatDate(res.check_out_date)}
                                        </p>
                                    </div>
                                    <div className="text-right text-sm">
                                        <p className="font-semibold">{formatCurrency(res.total_amount)}</p>
                                        <p className="text-xs text-muted-foreground">
                                            Balance: {formatCurrency(res.remaining_balance)}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
