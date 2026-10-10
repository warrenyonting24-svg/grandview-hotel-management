import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { index as roomsIndex } from '@/actions/App/Http/Controllers/RoomController';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';

type RoomOverview = {
    available: number;
    occupied: number;
    reserved: number;
    cleaning: number;
    maintenance: number;
    inactive: number;
    total: number;
};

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

type DashboardOperationalLedgerProps = {
    stats: DashboardStats;
    roomOverview: RoomOverview;
    isAccountant: boolean;
};

export function DashboardOperationalLedger({
    stats,
    roomOverview,
    isAccountant,
}: DashboardOperationalLedgerProps) {
    const totalActiveRooms = roomOverview.total - roomOverview.inactive;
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
        <section aria-label="Property Capacity & Operational Ledger" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
                <div>
                    <p className="text-brand-burgundy dark:text-rose-400 text-[10px] font-semibold tracking-[0.2em] uppercase">
                        Property Status & Capacity
                    </p>
                    <h2 className="text-foreground font-serif text-2xl font-medium tracking-tight">
                        Operational Ledger
                    </h2>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{roomOverview.total} total rooms</span>
                    <span className="text-border">·</span>
                    <span>{occupiedPercent}% occupied</span>
                    <span className="text-border">·</span>
                    <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="h-auto p-0 text-xs text-muted-foreground hover:text-brand-burgundy dark:hover:text-rose-400"
                    >
                        <Link href={roomsIndex.url()}>
                            Manage inventory
                            <ArrowUpRight className="ml-1 size-3.5" aria-hidden="true" />
                        </Link>
                    </Button>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                {/* Primary Operational Numbers */}
                <div className="grid grid-cols-2 divide-y divide-border border-b border-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                    {isAccountant ? (
                        <>
                            <div className="p-4 sm:p-5">
                                <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Today's Payments
                                </span>
                                <p className="text-foreground mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
                                    {formatCurrency(stats.today_payments_total)}
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    Settlements received today
                                </p>
                            </div>
                            <div className="p-4 sm:p-5">
                                <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Total Rooms
                                </span>
                                <p className="text-foreground mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
                                    {stats.total_rooms}
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    Property inventory
                                </p>
                            </div>
                            <div className="p-4 sm:p-5">
                                <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Available Rooms
                                </span>
                                <p className="text-brand-success mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
                                    {stats.available_rooms}
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    Ready for check-in
                                </p>
                            </div>
                            <div className="p-4 sm:p-5">
                                <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Occupied Rooms
                                </span>
                                <p className="text-foreground mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
                                    {stats.occupied_rooms}
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    In-house occupancy
                                </p>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="p-4 sm:p-5">
                                <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Today's Arrivals
                                </span>
                                <p className="text-foreground mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
                                    {stats.today_arrivals_count}
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    Scheduled check-ins
                                </p>
                            </div>
                            <div className="p-4 sm:p-5">
                                <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Currently Staying
                                </span>
                                <p className="text-foreground mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
                                    {stats.current_stays_count}
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    In-house active guests
                                </p>
                            </div>
                            <div className="p-4 sm:p-5">
                                <span className="text-muted-foreground text-[10px] font-semibold tracking-[0.2em] uppercase">
                                    Today's Departures
                                </span>
                                <p className="text-foreground mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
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
                                <p className="text-brand-success mt-2 font-serif text-2xl font-bold tabular-nums sm:text-3xl">
                                    {stats.available_rooms}
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    Ready for occupancy
                                </p>
                            </div>
                        </>
                    )}
                </div>

                {/* Capacity Distribution Bar */}
                <div
                    className="flex h-2 w-full overflow-hidden bg-muted"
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
                        className="bg-destructive transition-all duration-300"
                        title={`Maintenance: ${roomOverview.maintenance}`}
                    />
                </div>

                {/* Room Status Micro-Breakdown */}
                <div className="grid grid-cols-2 divide-y divide-border bg-muted/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:grid-cols-6">
                    <div className="p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="size-2 rounded-full bg-brand-success" aria-hidden="true" />
                            <span>Available</span>
                        </div>
                        <p className="mt-1.5 font-serif text-xl font-bold tabular-nums text-foreground">
                            {roomOverview.available}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{availablePercent}% ready</p>
                    </div>

                    <div className="p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="size-2 rounded-full bg-brand-burgundy dark:bg-rose-400" aria-hidden="true" />
                            <span>Reserved</span>
                        </div>
                        <p className="mt-1.5 font-serif text-xl font-bold tabular-nums text-foreground">
                            {roomOverview.reserved}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">Committed</p>
                    </div>

                    <div className="p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
                            <span>Cleaning</span>
                        </div>
                        <p className="mt-1.5 font-serif text-xl font-bold tabular-nums text-foreground">
                            {roomOverview.cleaning}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">Turnover queue</p>
                    </div>

                    <div className="p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="size-2 rounded-full bg-blue-500" aria-hidden="true" />
                            <span>Occupied</span>
                        </div>
                        <p className="mt-1.5 font-serif text-xl font-bold tabular-nums text-foreground">
                            {roomOverview.occupied}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{occupiedPercent}% occupancy</p>
                    </div>

                    <div className="p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
                            <span>Maintenance</span>
                        </div>
                        <p className="mt-1.5 font-serif text-xl font-bold tabular-nums text-foreground">
                            {roomOverview.maintenance}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {roomOverview.maintenance > 0 ? 'Out of service' : 'Zero locks'}
                        </p>
                    </div>

                    <div className="p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="size-2 rounded-full bg-muted-foreground/60" aria-hidden="true" />
                            <span>Inactive</span>
                        </div>
                        <p className="mt-1.5 font-serif text-xl font-bold tabular-nums text-foreground">
                            {roomOverview.inactive}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">Off-market</p>
                    </div>
                </div>
            </div>
        </section>
    );
}
