import {
    AlertCircle,
    AlertTriangle,
    BedDouble,
    CheckCircle2,
    LogIn,
    LogOut,
    Users,
} from 'lucide-react';

type FrontDeskMetricsProps = {
    metrics: {
        arrivals_total: number;
        arrivals_pending: number;
        arrivals_checked_in: number;
        arrivals_unready: number;
        departures_total: number;
        departures_pending: number;
        departures_checked_out: number;
        departures_unsettled: number;
        in_house_total: number;
        rooms_total: number;
        rooms_available: number;
        rooms_occupied: number;
        rooms_cleaning: number;
        rooms_maintenance: number;
    };
};

export function FrontDeskMetrics({ metrics }: FrontDeskMetricsProps) {
    const occupancyRate =
        metrics.rooms_total > 0
            ? Math.round((metrics.rooms_occupied / metrics.rooms_total) * 100)
            : 0;

    return (
        <section
            aria-label="Front Desk Operational Summary"
            className="rounded-xl border border-border bg-card shadow-2xs divide-y sm:divide-y-0 sm:divide-x grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden"
        >
            {/* 1. Today's Arrivals */}
            <div className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Today's Arrivals
                    </span>
                    <div className="flex size-7 items-center justify-center rounded-lg bg-brand-burgundy/10 text-brand-burgundy dark:bg-rose-500/15 dark:text-rose-300">
                        <LogIn className="size-3.5" />
                    </div>
                </div>

                <div>
                    <div className="flex items-baseline gap-2">
                        <span className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                            {metrics.arrivals_pending}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            pending of <strong className="text-foreground font-semibold">{metrics.arrivals_total}</strong> expected
                        </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/60 pt-2">
                        <span className="text-muted-foreground">
                            Checked In: <strong className="text-foreground font-semibold">{metrics.arrivals_checked_in}</strong>
                        </span>
                        {metrics.arrivals_unready > 0 ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="size-3" />
                                {metrics.arrivals_unready} Unready
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="size-3" /> All Ready
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* 2. Today's Departures */}
            <div className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Today's Departures
                    </span>
                    <div className="flex size-7 items-center justify-center rounded-lg bg-brand-burgundy/10 text-brand-burgundy dark:bg-rose-500/15 dark:text-rose-300">
                        <LogOut className="size-3.5" />
                    </div>
                </div>

                <div>
                    <div className="flex items-baseline gap-2">
                        <span className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                            {metrics.departures_pending}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            pending of <strong className="text-foreground font-semibold">{metrics.departures_total}</strong> expected
                        </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/60 pt-2">
                        <span className="text-muted-foreground">
                            Checked Out: <strong className="text-foreground font-semibold">{metrics.departures_checked_out}</strong>
                        </span>
                        {metrics.departures_unsettled > 0 ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                <AlertCircle className="size-3" />
                                {metrics.departures_unsettled} Due
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="size-3" /> All Settled
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* 3. In-House Occupancy */}
            <div className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        In-House Guests
                    </span>
                    <div className="flex size-7 items-center justify-center rounded-lg bg-brand-burgundy/10 text-brand-burgundy dark:bg-rose-500/15 dark:text-rose-300">
                        <Users className="size-3.5" />
                    </div>
                </div>

                <div>
                    <div className="flex items-baseline gap-2">
                        <span className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                            {metrics.in_house_total}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            guests in <strong className="text-foreground font-semibold">{metrics.rooms_occupied}</strong> rooms
                        </span>
                    </div>

                    <div className="mt-2.5 border-t border-border/60 pt-2">
                        <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-muted-foreground">Occupancy Rate:</span>
                            <span className="font-mono font-semibold text-foreground">{occupancyRate}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted/60 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-brand-burgundy transition-all duration-300"
                                style={{ width: `${Math.min(100, Math.max(0, occupancyRate))}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* 4. Physical Room Inventory Status */}
            <div className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Physical Room Status
                    </span>
                    <div className="flex size-7 items-center justify-center rounded-lg bg-brand-burgundy/10 text-brand-burgundy dark:bg-rose-500/15 dark:text-rose-300">
                        <BedDouble className="size-3.5" />
                    </div>
                </div>

                <div>
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 py-1.5 px-1">
                            <span className="block font-serif text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 leading-none">
                                {metrics.rooms_available}
                            </span>
                            <span className="text-[9px] font-bold tracking-wider uppercase text-emerald-800 dark:text-emerald-400 mt-1 block">
                                Ready
                            </span>
                        </div>

                        <div className="rounded-lg border border-blue-500/25 bg-blue-500/10 py-1.5 px-1">
                            <span className="block font-serif text-base sm:text-lg font-bold text-blue-700 dark:text-blue-300 leading-none">
                                {metrics.rooms_occupied}
                            </span>
                            <span className="text-[9px] font-bold tracking-wider uppercase text-blue-800 dark:text-blue-400 mt-1 block">
                                Occupied
                            </span>
                        </div>

                        <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 py-1.5 px-1">
                            <span className="block font-serif text-base sm:text-lg font-bold text-amber-700 dark:text-amber-300 leading-none">
                                {metrics.rooms_cleaning}
                            </span>
                            <span className="text-[9px] font-bold tracking-wider uppercase text-amber-800 dark:text-amber-400 mt-1 block">
                                Cleaning
                            </span>
                        </div>

                        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 py-1.5 px-1">
                            <span className="block font-serif text-base sm:text-lg font-bold text-rose-700 dark:text-rose-300 leading-none">
                                {metrics.rooms_maintenance}
                            </span>
                            <span className="text-[9px] font-bold tracking-wider uppercase text-rose-800 dark:text-rose-400 mt-1 block">
                                Maint.
                            </span>
                        </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/60 pt-2 text-muted-foreground">
                        <span>Total Room Inventory:</span>
                        <strong className="text-foreground font-semibold">{metrics.rooms_total} rooms</strong>
                    </div>
                </div>
            </div>
        </section>
    );
}
