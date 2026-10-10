import { Link } from '@inertiajs/react';
import {
    ArrowRightLeft,
    BedDouble,
    CheckCircle2,
    Clock,
    FileText,
    LogIn,
    LogOut,
    Plus,
    RotateCcw,
    Sparkles,
    User,
    Wrench,
} from 'lucide-react';
import { folio, show as showReservation } from '@/actions/App/Http/Controllers/ReservationController';
import { RoomStatusBadge } from '@/components/room-status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, titleize } from '@/lib/format';
import type { RoomRackItem, RoomRackReservation } from '@/pages/front-desk/index';

type RoomRackBoardProps = {
    rooms: RoomRackItem[];
    canManage: boolean;
    onCheckIn: (reservation: RoomRackReservation) => void;
    onCheckOut: (reservation: RoomRackReservation) => void;
    onMoveRoom: (room: RoomRackItem) => void;
    onResetFilters?: () => void;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function RoomRackBoard({
    rooms,
    canManage,
    onCheckIn,
    onCheckOut,
    onMoveRoom,
    onResetFilters,
}: RoomRackBoardProps) {
    if (rooms.length === 0) {
        return (
            <div className="rounded-xl border border-border bg-card p-12 text-center text-sm shadow-2xs">
                <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground mb-3">
                    <BedDouble className="size-6" />
                </div>
                <h3 className="font-serif text-lg font-bold text-foreground">No Rooms Found</h3>
                <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
                    No hotel rooms match your current search query or active filter settings.
                </p>
                {onResetFilters && (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onResetFilters}
                        className="mt-4 gap-1.5 text-xs"
                    >
                        <RotateCcw className="size-3.5" />
                        Reset All Filters
                    </Button>
                )}
            </div>
        );
    }

    // Group rooms by numeric floor
    const floors = Array.from(new Set(rooms.map((r) => Number(r.floor)))).sort((a, b) => a - b);

    return (
        <div className="space-y-6">
            {floors.map((floor) => {
                const floorRooms = rooms
                    .filter((r) => Number(r.floor) === floor)
                    .sort((a, b) => a.room_number.localeCompare(b.room_number, undefined, { numeric: true }));

                const readyCount = floorRooms.filter((r) => r.status === 'available').length;
                const occupiedCount = floorRooms.filter((r) => r.status === 'occupied').length;
                const cleaningCount = floorRooms.filter((r) => r.status === 'cleaning').length;
                const maintenanceCount = floorRooms.filter((r) => r.status === 'maintenance').length;

                return (
                    <section
                        key={floor}
                        id={`floor-section-${floor}`}
                        aria-labelledby={`floor-heading-${floor}`}
                        className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs"
                    >
                        {/* Floor Section Header */}
                        <div className="flex flex-wrap items-center justify-between border-b border-border bg-muted/30 px-4 py-3 sm:px-5">
                            <div className="flex items-center gap-3">
                                <span
                                    id={`floor-heading-${floor}`}
                                    className="font-serif text-base font-bold tracking-tight text-foreground sm:text-lg"
                                >
                                    Floor {floor}
                                </span>
                                <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                                    {floorRooms.length} {floorRooms.length === 1 ? 'Room' : 'Rooms'}
                                </span>
                            </div>

                            {/* Floor Micro Status Breakdown */}
                            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
                                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                    {readyCount} Ready
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400">
                                    <span className="size-1.5 rounded-full bg-blue-500" />
                                    {occupiedCount} In-House
                                </span>
                                {cleaningCount > 0 && (
                                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                                        <span className="size-1.5 rounded-full bg-amber-500" />
                                        {cleaningCount} Cleaning
                                    </span>
                                )}
                                {maintenanceCount > 0 && (
                                    <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                                        <span className="size-1.5 rounded-full bg-rose-500" />
                                        {maintenanceCount} Maint.
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Room Grid */}
                        <div className="grid gap-3.5 p-3.5 sm:p-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                            {floorRooms.map((room) => {
                                const isAvailable = room.status === 'available';
                                const isOccupied = room.status === 'occupied';
                                const isCleaning = room.status === 'cleaning';
                                const isMaintenance = room.status === 'maintenance';

                                const occupant = room.current_reservation;
                                const arrival = room.today_arrival;
                                const departure = room.today_departure;

                                return (
                                    <article
                                        key={room.id}
                                        className="group relative flex flex-col justify-between rounded-xl border border-border/80 bg-card p-3.5 text-xs transition-all duration-150 hover:border-brand-burgundy/40 dark:hover:border-brand-gold-text/40 shadow-2xs hover:shadow-xs min-h-[175px]"
                                    >
                                        <div className="space-y-2.5">
                                            {/* A. Room Identity Header */}
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex items-baseline gap-2">
                                                        <span className="font-serif text-xl font-bold tracking-tight text-foreground">
                                                            {room.room_number}
                                                        </span>
                                                        <span className="text-[11px] font-mono text-muted-foreground/80">
                                                            {formatCurrency(room.price_per_night)}/nt
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        {titleize(room.room_type)} · {room.capacity} {room.capacity === 1 ? 'guest' : 'guests'}
                                                    </p>
                                                </div>
                                                <RoomStatusBadge status={room.status} dot />
                                            </div>

                                            {/* B. Guest & Reservation Information */}
                                            {/* In-House Occupant Card */}
                                            {occupant && (
                                                <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5 text-xs space-y-1.5">
                                                    <div className="flex items-center justify-between gap-1 font-medium">
                                                        <span className="truncate font-semibold text-foreground flex items-center gap-1">
                                                            <User className="size-3 text-muted-foreground/70 shrink-0" />
                                                            {occupant.guest
                                                                ? `${occupant.guest.first_name} ${occupant.guest.last_name}`
                                                                : 'In-House Guest'}
                                                        </span>
                                                        <Link
                                                            href={showReservation.url(occupant.id)}
                                                            className="text-[10px] font-mono text-brand-burgundy dark:text-rose-400 hover:underline shrink-0"
                                                            title={`View reservation ${occupant.reservation_number}`}
                                                            aria-label={`View reservation ${occupant.reservation_number}`}
                                                        >
                                                            {occupant.reservation_number}
                                                        </Link>
                                                    </div>

                                                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                                        <span className="flex items-center gap-1">
                                                            <Clock className="size-3 text-muted-foreground/60 shrink-0" />
                                                            {formatDate(occupant.check_in_date)} → {formatDate(occupant.check_out_date)}
                                                        </span>

                                                        {/* C. Financial Information */}
                                                        {canManage && occupant.remaining_balance !== undefined && (
                                                            <span
                                                                className={
                                                                    Number(occupant.remaining_balance) > 0
                                                                        ? 'font-semibold text-amber-600 dark:text-amber-400'
                                                                        : 'font-medium text-emerald-600 dark:text-emerald-400'
                                                                }
                                                            >
                                                                {Number(occupant.remaining_balance) > 0
                                                                    ? `${formatCurrency(occupant.remaining_balance)} due`
                                                                    : 'Settled'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Today's Departure Banner */}
                                            {departure && (
                                                <div className="flex items-center justify-between rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                                    <span className="flex items-center gap-1.5">
                                                        <LogOut className="size-3 shrink-0" /> Departs Today
                                                    </span>
                                                    {canManage && (
                                                        <span>
                                                            {Number(departure.remaining_balance ?? 0) > 0
                                                                ? `${formatCurrency(departure.remaining_balance!)} due`
                                                                : 'Settled'}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {/* Today's Arrival Banner */}
                                            {arrival && (
                                                <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                                                    <span className="flex items-center gap-1.5 truncate">
                                                        <LogIn className="size-3 shrink-0" /> Arriving:{' '}
                                                        {arrival.guest?.last_name ?? 'Guest'}
                                                    </span>
                                                    <span className="font-mono text-[10px]">
                                                        {arrival.reservation_number}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Vacant & Ready Indicator */}
                                            {isAvailable && !arrival && !departure && (
                                                <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 py-1">
                                                    <CheckCircle2 className="size-3.5 shrink-0" />
                                                    <span>Vacant &amp; Ready for Guests</span>
                                                </div>
                                            )}

                                            {/* Cleaning Turnover Indicator */}
                                            {isCleaning && !occupant && !departure && (
                                                <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400 py-1">
                                                    <Sparkles className="size-3.5 shrink-0" />
                                                    <span>Turnover in Progress · Housekeeping</span>
                                                </div>
                                            )}

                                            {/* Maintenance Indicator */}
                                            {isMaintenance && (
                                                <div className="flex items-center gap-1.5 text-[11px] text-rose-700 dark:text-rose-400 py-1">
                                                    <Wrench className="size-3.5 shrink-0" />
                                                    <span>Held for Maintenance · Out of Order</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* D. Contextual Action Bar */}
                                        <div className="mt-3 pt-2.5 border-t border-border/80 flex items-center justify-between gap-1.5">
                                            <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                                {isOccupied ? 'In-House' : isCleaning ? 'Turnover' : isMaintenance ? 'Locked' : 'Available'}
                                            </span>

                                            <div className="flex items-center gap-1">
                                                {/* Arrival Today Action */}
                                                {arrival && canManage && (
                                                    <Button
                                                        size="sm"
                                                        onClick={() => onCheckIn(arrival)}
                                                        disabled={!isAvailable}
                                                        className="h-7 px-2.5 text-[11px] bg-brand-burgundy text-white hover:bg-brand-burgundy-hover shadow-2xs gap-1"
                                                        aria-label={`Check in ${arrival.guest?.last_name ?? 'guest'} to Room ${room.room_number}`}
                                                        title={isAvailable ? 'Check in guest' : 'Room is not yet marked ready for check-in'}
                                                    >
                                                        <LogIn className="size-3" />
                                                        Check In
                                                    </Button>
                                                )}

                                                {/* Departure Today Action */}
                                                {departure && canManage && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => onCheckOut(departure)}
                                                        className="h-7 px-2 text-[11px] border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 gap-1"
                                                        aria-label={`Check out Room ${room.room_number}`}
                                                    >
                                                        <LogOut className="size-3" />
                                                        Check Out
                                                    </Button>
                                                )}

                                                {/* Vacant Walk-in Booking Action */}
                                                {isAvailable && !arrival && canManage && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-brand-burgundy hover:bg-brand-burgundy/10 gap-1"
                                                        title={`Create walk-in booking for Room ${room.room_number}`}
                                                    >
                                                        <Link href={`/reservations/create?room_id=${room.id}`}>
                                                            <Plus className="size-3" />
                                                            Walk-in
                                                        </Link>
                                                    </Button>
                                                )}

                                                {/* Housekeeping Shortcut */}
                                                {isCleaning && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                                                        title="Open housekeeping board"
                                                    >
                                                        <Link href="/housekeeping">Housekeeping</Link>
                                                    </Button>
                                                )}

                                                {/* In-House Occupant Transfer / Folio Actions */}
                                                {occupant && canManage && !departure && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => onMoveRoom(room)}
                                                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                                                        title="Transfer to another room"
                                                        aria-label={`Move guest from Room ${room.room_number}`}
                                                    >
                                                        <ArrowRightLeft className="size-3 mr-1" /> Move
                                                    </Button>
                                                )}

                                                {occupant && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        asChild
                                                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                                                        aria-label={`View folio for Room ${room.room_number}`}
                                                    >
                                                        <Link href={folio.url(occupant.id)}>
                                                            <FileText className="size-3 mr-1" /> Folio
                                                        </Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
