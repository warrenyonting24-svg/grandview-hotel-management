import { Link } from '@inertiajs/react';
import { BedDouble, LogIn, LogOut } from 'lucide-react';
import { show as reservationShow } from '@/actions/App/Http/Controllers/ReservationController';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import type { Reservation } from '@/types';

type DashboardLiveMovementsProps = {
    todayArrivals: Reservation[];
    currentStays: Reservation[];
    todayDepartures: Reservation[];
};

const formatShortDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
};

export function DashboardLiveMovements({
    todayArrivals,
    currentStays,
    todayDepartures,
}: DashboardLiveMovementsProps) {
    const panels = [
        {
            title: "Today's Arrivals",
            icon: LogIn,
            badgeClass: 'text-brand-burgundy dark:text-rose-400',
            rows: todayArrivals,
            empty: 'No arrivals scheduled today.',
        },
        {
            title: 'Currently Staying',
            icon: BedDouble,
            badgeClass: 'text-blue-600 dark:text-blue-400',
            rows: currentStays,
            empty: 'No guests currently in-house.',
        },
        {
            title: "Today's Departures",
            icon: LogOut,
            badgeClass: 'text-amber-600 dark:text-amber-400',
            rows: todayDepartures,
            empty: 'No departures scheduled today.',
        },
    ];

    return (
        <section aria-label="Today's Live Movement" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
                <div>
                    <p className="text-brand-burgundy dark:text-rose-400 text-[10px] font-semibold tracking-[0.2em] uppercase">
                        Live Guest Movement
                    </p>
                    <h2 className="text-foreground font-serif text-2xl font-medium tracking-tight">
                        Arrivals, In-House & Departures
                    </h2>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>
                        Active Stays:{' '}
                        <strong className="text-foreground font-semibold">
                            {currentStays.length}
                        </strong>
                    </span>
                </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                {panels.map(({ title, icon: Icon, badgeClass, rows, empty }) => (
                    <section
                        key={title}
                        aria-label={title}
                        className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs flex flex-col justify-between"
                    >
                        <div>
                            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3 sm:px-5">
                                <div className="flex items-center gap-2">
                                    <Icon className={`size-4 ${badgeClass}`} aria-hidden="true" />
                                    <h3 className="font-serif text-base font-semibold text-foreground">{title}</h3>
                                </div>
                                <span className="font-mono text-xs font-semibold text-muted-foreground">
                                    {rows.length}
                                </span>
                            </div>

                            {rows.length === 0 ? (
                                <p className="px-5 py-10 text-xs text-center text-muted-foreground">{empty}</p>
                            ) : (
                                <div className="divide-y divide-border">
                                    {rows.slice(0, 5).map((reservation) => (
                                        <Link
                                            key={reservation.id}
                                            href={reservationShow.url(reservation.id)}
                                            className="block px-4 py-3 transition-colors hover:bg-muted/20 sm:px-5"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <p className="font-serif font-bold text-sm text-foreground">
                                                        Room {reservation.room?.room_number ?? 'Unassigned'}
                                                    </p>
                                                    <p className="text-xs font-medium text-muted-foreground">
                                                        {reservation.guest
                                                            ? `${reservation.guest.first_name} ${reservation.guest.last_name}`
                                                            : 'Guest unavailable'}
                                                    </p>
                                                </div>
                                                <ReservationStatusBadge status={reservation.status} />
                                            </div>
                                            <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                                                <span className="font-mono text-brand-burgundy dark:text-rose-400">
                                                    {reservation.reservation_number}
                                                </span>
                                                <span>
                                                    {formatShortDate(reservation.check_in_date)} →{' '}
                                                    {formatShortDate(reservation.check_out_date)}
                                                </span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>

                        {rows.length > 5 && (
                            <div className="border-t border-border bg-muted/20 px-4 py-2 text-center text-[11px] text-muted-foreground">
                                +{rows.length - 5} more guests
                            </div>
                        )}
                    </section>
                ))}
            </div>
        </section>
    );
}
