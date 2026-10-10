import { Link } from '@inertiajs/react';
import { FileText, LogOut } from 'lucide-react';
import { folio, show as showReservation } from '@/actions/App/Http/Controllers/ReservationController';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';
import type { Reservation } from '@/types';

type FrontDeskDeparturesQueueProps = {
    departures: Reservation[];
    onCheckOut: (reservation: Reservation) => void;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function FrontDeskDeparturesQueue({
    departures,
    onCheckOut,
}: FrontDeskDeparturesQueueProps) {
    return (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                        <tr>
                            <th className="px-4 py-3">Reservation</th>
                            <th className="px-4 py-3">Guest</th>
                            <th className="px-4 py-3">Room</th>
                            <th className="px-4 py-3">Stay Dates</th>
                            <th className="px-4 py-3">Folio Balance</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {departures.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                                    No departures scheduled for today matching the filters.
                                </td>
                            </tr>
                        ) : (
                            departures.map((res) => {
                                const remaining = Number(res.remaining_balance ?? 0);
                                const isPaid = remaining <= 0;
                                const isCheckedOut = res.status === 'checked_out';

                                return (
                                    <tr key={res.id} className="hover:bg-muted/20 transition-colors">
                                        <td className="px-4 py-3 font-mono font-medium">
                                            <Link
                                                href={showReservation.url(res.id)}
                                                className="text-brand-burgundy dark:text-rose-400 hover:underline"
                                            >
                                                {res.reservation_number}
                                            </Link>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-foreground">
                                                {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : '—'}
                                            </div>
                                            <div className="text-muted-foreground text-[11px]">
                                                {res.guest?.phone || res.guest?.email || '—'}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-foreground">
                                                {res.room ? `Room ${res.room.room_number}` : '—'}
                                            </div>
                                            <div className="text-muted-foreground text-[11px] capitalize">
                                                {res.room?.room_type}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            <div>
                                                {formatDate(res.check_in_date)} → {formatDate(res.check_out_date)}
                                            </div>
                                            <div className="text-[11px]">{res.number_of_nights} night(s)</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="text-[11px]">
                                                {isPaid ? (
                                                    <span className="inline-flex items-center gap-1 font-semibold text-brand-success">
                                                        Settled / Fully Paid
                                                    </span>
                                                ) : (
                                                    <span className="font-serif font-bold text-amber-600 dark:text-amber-400 text-sm">
                                                        {formatCurrency(remaining)} due
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[10px] text-muted-foreground">
                                                Total: {formatCurrency(res.total_amount)}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <ReservationStatusBadge status={res.status} />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {!isCheckedOut && (
                                                    <Button
                                                        size="sm"
                                                        onClick={() => onCheckOut(res)}
                                                        aria-label={`Check out and settle folio for ${res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'}, Room ${res.room?.room_number ?? 'unassigned'}`}
                                                        className="h-7 text-xs px-2.5 gap-1 bg-amber-600 hover:bg-amber-700 text-white"
                                                    >
                                                        <LogOut className="size-3" />
                                                        Check Out & Settle
                                                    </Button>
                                                )}

                                                <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                                                    <a
                                                        href={folio.url(res.id)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        aria-label={`View folio for ${res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'}, reservation ${res.reservation_number}`}
                                                        title="View Folio"
                                                    >
                                                        <FileText className="size-3.5 text-muted-foreground" />
                                                    </a>
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
