import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import {
    index as reservationsIndex,
    show as reservationShow,
} from '@/actions/App/Http/Controllers/ReservationController';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, titleize } from '@/lib/format';
import type { Reservation } from '@/types';

type DashboardRecentReservationsProps = {
    reservations: Reservation[];
};

const formatShortDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
};

export function DashboardRecentReservations({ reservations }: DashboardRecentReservationsProps) {
    return (
        <section aria-label="Recent Reservations" className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-border pb-3">
                <div>
                    <p className="text-brand-burgundy dark:text-rose-400 text-[10px] font-semibold tracking-[0.2em] uppercase">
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
                    className="text-muted-foreground hover:text-brand-burgundy dark:hover:text-rose-400 h-auto p-0 text-xs"
                >
                    <Link href={reservationsIndex.url()}>
                        View all reservations
                        <ArrowUpRight className="ml-1 size-3.5" aria-hidden="true" />
                    </Link>
                </Button>
            </div>

            {reservations.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-12 text-center text-xs text-muted-foreground shadow-2xs">
                    No reservations recorded yet.
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Reservation #</th>
                                    <th className="px-4 py-3">Guest</th>
                                    <th className="px-4 py-3">Assigned Room</th>
                                    <th className="px-4 py-3">Stay Period</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Total Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {reservations.map((res) => (
                                    <tr key={res.id} className="hover:bg-muted/20 transition-colors">
                                        <td className="px-4 py-3 font-mono font-medium">
                                            <Link
                                                href={reservationShow.url(res.id)}
                                                className="text-brand-burgundy dark:text-rose-400 hover:underline"
                                            >
                                                {res.reservation_number}
                                            </Link>
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-foreground">
                                            {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {res.room ? (
                                                <span>
                                                    Room {res.room.room_number} · {titleize(res.room.room_type)}
                                                </span>
                                            ) : (
                                                'Unassigned'
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {formatShortDate(res.check_in_date)} – {formatShortDate(res.check_out_date)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <ReservationStatusBadge status={res.status} />
                                        </td>
                                        <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">
                                            {formatCurrency(res.total_amount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </section>
    );
}
