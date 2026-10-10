import { Link } from '@inertiajs/react';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { index as housekeepingIndex } from '@/actions/App/Http/Controllers/HousekeepingController';
import { folio, show as showReservation } from '@/actions/App/Http/Controllers/ReservationController';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';
import type { Reservation } from '@/types';

type FrontDeskAttentionQueueProps = {
    attention: {
        unready_arrivals: Reservation[];
        unsettled_departures: Reservation[];
        overstays: Reservation[];
    };
    onCheckOut: (reservation: Reservation) => void;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function FrontDeskAttentionQueue({
    attention,
    onCheckOut,
}: FrontDeskAttentionQueueProps) {
    const totalExceptionsCount =
        attention.unready_arrivals.length +
        attention.unsettled_departures.length +
        attention.overstays.length;

    if (totalExceptionsCount === 0) {
        return (
            <div className="rounded-xl border border-brand-success/30 bg-brand-success/5 p-10 text-center text-sm text-brand-success flex flex-col items-center justify-center gap-2 shadow-2xs">
                <CheckCircle2 className="size-8 text-brand-success" />
                <span className="font-semibold text-base text-foreground">
                    All Front Desk Operations Running Cleanly
                </span>
                <p className="text-xs text-muted-foreground max-w-md">
                    No arrival room discrepancies, no unsettled checkout blocks, and no overdue stay records currently require front-desk attention.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {/* 1. Unready Arrival Rooms */}
            {attention.unready_arrivals.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-card overflow-hidden shadow-2xs">
                    <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
                            <h3 className="font-semibold text-sm text-amber-900 dark:text-amber-200">
                                Arrival Rooms Requiring Housekeeping Turnover ({attention.unready_arrivals.length})
                            </h3>
                        </div>
                        <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                            <Link href={housekeepingIndex()}>Open Housekeeping Board</Link>
                        </Button>
                    </div>
                    <div className="divide-y divide-border">
                        {attention.unready_arrivals.map((res) => (
                            <div key={res.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                                <div>
                                    <div className="font-semibold text-foreground">
                                        {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'} —{' '}
                                        <span className="text-amber-600 dark:text-amber-400 font-bold">
                                            Room {res.room?.room_number} is {res.room?.status}
                                        </span>
                                    </div>
                                    <p className="text-muted-foreground text-[11px]">
                                        Scheduled arrival today ({formatDate(res.check_in_date)}). Room must be marked Available by housekeeping before check-in can proceed.
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                                        <Link href={showReservation.url(res.id)}>View Reservation</Link>
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 2. Unsettled Departures */}
            {attention.unsettled_departures.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-card overflow-hidden shadow-2xs">
                    <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-3 flex items-center gap-2">
                        <AlertCircle className="size-4 text-amber-600 dark:text-amber-400" />
                        <h3 className="font-semibold text-sm text-amber-900 dark:text-amber-200">
                            Today's Departures with Outstanding Balances ({attention.unsettled_departures.length})
                        </h3>
                    </div>
                    <div className="divide-y divide-border">
                        {attention.unsettled_departures.map((res) => (
                            <div key={res.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                                <div>
                                    <div className="font-semibold text-foreground">
                                        {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'} (Room {res.room?.room_number})
                                    </div>
                                    <p className="text-amber-600 dark:text-amber-400 font-semibold text-[11px]">
                                        Outstanding Folio Balance: {formatCurrency(res.remaining_balance ?? 0)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Button
                                        size="sm"
                                        onClick={() => onCheckOut(res)}
                                        className="h-7 text-xs px-2.5 bg-brand-burgundy hover:bg-brand-burgundy-hover text-white"
                                    >
                                        Settle & Check Out
                                    </Button>
                                    <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                                        <a href={folio.url(res.id)} target="_blank" rel="noreferrer">
                                            View Folio
                                        </a>
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 3. Overdue Stays */}
            {attention.overstays.length > 0 && (
                <div className="rounded-xl border border-destructive/35 bg-card overflow-hidden shadow-2xs">
                    <div className="bg-destructive/10 border-b border-destructive/20 px-4 py-3 flex items-center gap-2">
                        <Clock className="size-4 text-destructive" />
                        <h3 className="font-semibold text-sm text-destructive">
                            Overdue In-House Guests / Overstays ({attention.overstays.length})
                        </h3>
                    </div>
                    <div className="divide-y divide-border">
                        {attention.overstays.map((res) => (
                            <div key={res.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                                <div>
                                    <div className="font-semibold text-foreground">
                                        {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'} (Room {res.room?.room_number})
                                    </div>
                                    <p className="text-destructive font-medium text-[11px]">
                                        Scheduled checkout was on {formatDate(res.check_out_date)} (Overdue)
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => onCheckOut(res)}
                                        className="h-7 text-xs px-2.5"
                                    >
                                        Process Checkout
                                    </Button>
                                    <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                                        <Link href={showReservation.url(res.id)}>View Details</Link>
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
