import { Link } from '@inertiajs/react';
import { ArrowRightLeft, FileText, LogOut } from 'lucide-react';
import { folio, show as showReservation } from '@/actions/App/Http/Controllers/ReservationController';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';
import type { Reservation } from '@/types';

type FrontDeskInHouseQueueProps = {
    inHouse: Reservation[];
    canManage: boolean;
    onMoveRoom: (reservation: Reservation) => void;
    onCheckOut: (reservation: Reservation) => void;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function FrontDeskInHouseQueue({
    inHouse,
    canManage,
    onMoveRoom,
    onCheckOut,
}: FrontDeskInHouseQueueProps) {
    return (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                        <tr>
                            <th className="px-4 py-3">Room</th>
                            <th className="px-4 py-3">Guest Name</th>
                            <th className="px-4 py-3">Stay Period</th>
                            <th className="px-4 py-3">Folio Balance</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {inHouse.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                                    No in-house guests currently checked in matching the filters.
                                </td>
                            </tr>
                        ) : (
                            inHouse.map((res) => {
                                const hasBalance = Number(res.remaining_balance ?? 0) > 0;

                                return (
                                    <tr key={res.id} className="hover:bg-muted/20 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-bold text-foreground font-serif text-sm">
                                                {res.room ? `Room ${res.room.room_number}` : '—'}
                                            </div>
                                            <div className="text-muted-foreground text-[11px] capitalize">
                                                Floor {res.room?.floor} • {res.room?.room_type}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-foreground">
                                                {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : '—'}
                                            </div>
                                            <Link
                                                href={showReservation.url(res.id)}
                                                className="font-mono text-[11px] text-brand-burgundy dark:text-rose-400 hover:underline"
                                            >
                                                {res.reservation_number}
                                            </Link>
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            <div>
                                                {formatDate(res.check_in_date)} → {formatDate(res.check_out_date)}
                                            </div>
                                            <div className="text-[11px]">
                                                Departing in{' '}
                                                <strong className="text-foreground">
                                                    {Math.max(
                                                        0,
                                                        Math.ceil(
                                                            (new Date(res.check_out_date).getTime() - new Date().getTime()) /
                                                                (1000 * 60 * 60 * 24),
                                                        ),
                                                    )}
                                                </strong>{' '}
                                                day(s)
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-medium text-foreground">
                                                {formatCurrency(res.total_charges ?? res.total_amount)}
                                            </div>
                                            <div className="text-[11px]">
                                                {hasBalance ? (
                                                    <span className="font-bold text-amber-600 dark:text-amber-400">
                                                        {formatCurrency(res.remaining_balance!)} due
                                                    </span>
                                                ) : (
                                                    <span className="text-brand-success font-medium">Settled</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <ReservationStatusBadge status="checked_in" />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {canManage && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => onMoveRoom(res)}
                                                        aria-label={`Transfer guest ${res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'} from Room ${res.room?.room_number ?? 'unassigned'} to another room`}
                                                        className="h-7 text-xs px-2 gap-1 border-border text-foreground hover:bg-muted"
                                                        title="Transfer to another room"
                                                    >
                                                        <ArrowRightLeft className="size-3" />
                                                        Move Room
                                                    </Button>
                                                )}

                                                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                                                    <a
                                                        href={folio.url(res.id)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        aria-label={`View folio and charges for ${res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'}, reservation ${res.reservation_number}`}
                                                        title="View Folio / Charges"
                                                    >
                                                        <FileText className="size-3.5 text-muted-foreground" />
                                                    </a>
                                                </Button>

                                                {canManage && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => onCheckOut(res)}
                                                        aria-label={`Check out ${res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'}, Room ${res.room?.room_number ?? 'unassigned'}`}
                                                        className="h-7 text-xs px-2.5 gap-1 border-blue-500/40 text-blue-700 dark:text-blue-300 hover:bg-blue-500/10"
                                                    >
                                                        <LogOut className="size-3" />
                                                        Check Out
                                                    </Button>
                                                )}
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
