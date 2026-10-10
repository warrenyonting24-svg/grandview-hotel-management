import { Link } from '@inertiajs/react';
import { FileText, LogIn, UserX } from 'lucide-react';
import { registrationCard, show as showReservation } from '@/actions/App/Http/Controllers/ReservationController';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';
import type { Reservation } from '@/types';

type FrontDeskArrivalsQueueProps = {
    arrivals: Reservation[];
    onCheckIn: (reservation: Reservation) => void;
    onNoShow: (reservation: Reservation) => void;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function FrontDeskArrivalsQueue({
    arrivals,
    onCheckIn,
    onNoShow,
}: FrontDeskArrivalsQueueProps) {
    return (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                        <tr>
                            <th className="px-4 py-3">Reservation</th>
                            <th className="px-4 py-3">Guest</th>
                            <th className="px-4 py-3">Room & Type</th>
                            <th className="px-4 py-3">Dates & Stay</th>
                            <th className="px-4 py-3">Balance</th>
                            <th className="px-4 py-3">Room Readiness</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {arrivals.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                                    No arrivals scheduled for today matching the filters.
                                </td>
                            </tr>
                        ) : (
                            arrivals.map((res) => {
                                const room = res.room;
                                const isCleanReady = room && room.status === 'available';
                                const isCleaning = room && room.status === 'cleaning';
                                const isOccupied = room && room.status === 'occupied';
                                const isMaintenance = room && room.status === 'maintenance';
                                const isAlreadyCheckedIn = res.status === 'checked_in';
                                const guestName = res.guest
                                    ? `${res.guest.first_name} ${res.guest.last_name}`
                                    : 'Guest';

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
                                                {room ? `Room ${room.room_number}` : 'Unassigned'}
                                            </div>
                                            <div className="text-muted-foreground text-[11px] capitalize">
                                                {room?.room_type} • Floor {room?.floor}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            <div>
                                                {formatDate(res.check_in_date)} → {formatDate(res.check_out_date)}
                                            </div>
                                            <div className="text-[11px]">
                                                {res.number_of_nights} night(s) • {res.adults} adult(s)
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-medium text-foreground">
                                                {formatCurrency(res.total_amount)}
                                            </div>
                                            <div className="text-[11px]">
                                                {Number(res.remaining_balance ?? 0) > 0 ? (
                                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                                        {formatCurrency(res.remaining_balance!)} balance
                                                    </span>
                                                ) : (
                                                    <span className="text-brand-success font-medium">Fully Paid</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {isAlreadyCheckedIn ? (
                                                <ReservationStatusBadge status="checked_in" />
                                            ) : isCleanReady ? (
                                                <Badge
                                                    variant="outline"
                                                    className="border-brand-success/40 bg-brand-success/10 text-brand-success font-medium"
                                                >
                                                    Ready for Check-In
                                                </Badge>
                                            ) : isCleaning ? (
                                                <Badge
                                                    variant="outline"
                                                    className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium"
                                                >
                                                    Turnover in Progress
                                                </Badge>
                                            ) : isOccupied ? (
                                                <Badge
                                                    variant="outline"
                                                    className="border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300 font-medium"
                                                >
                                                    Occupied (Departs Today)
                                                </Badge>
                                            ) : isMaintenance ? (
                                                <Badge
                                                    variant="outline"
                                                    className="border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-medium"
                                                >
                                                    Under Maintenance
                                                </Badge>
                                            ) : (
                                                <span className="text-muted-foreground">—</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {!isAlreadyCheckedIn && (
                                                    <Button
                                                        size="sm"
                                                        disabled={!isCleanReady}
                                                        onClick={() => onCheckIn(res)}
                                                        aria-label={`Check in ${guestName}, Room ${res.room?.room_number ?? 'unassigned'}`}
                                                        className="h-7 text-xs px-2.5 gap-1 bg-brand-burgundy hover:bg-brand-burgundy-hover text-white"
                                                        title={
                                                            isCleanReady
                                                                ? 'Check-in Guest'
                                                                : 'Room is not ready. Housekeeping turnover required.'
                                                        }
                                                    >
                                                        <LogIn className="size-3" />
                                                        Check In
                                                    </Button>
                                                )}

                                                {!isAlreadyCheckedIn && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => onNoShow(res)}
                                                        aria-label={`Mark no-show for ${guestName}, reservation ${res.reservation_number}`}
                                                        className="h-7 text-xs px-2 gap-1 border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10"
                                                        title="Mark No-Show"
                                                    >
                                                        <UserX className="size-3" />
                                                    </Button>
                                                )}

                                                <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                                                    <a
                                                        href={registrationCard.url(res.id)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        aria-label={`Print registration card for ${guestName}`}
                                                        title="Print Registration Card"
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
