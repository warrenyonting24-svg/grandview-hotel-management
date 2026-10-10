import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    BedDouble,
    CheckCircle2,
    LayoutGrid,
    Loader2,
    LogIn,
    LogOut,
    Plus,
    RefreshCw,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import FrontDeskController, { index as frontDeskIndex } from '@/actions/App/Http/Controllers/FrontDeskController';
import { create as createReservation, noShow } from '@/actions/App/Http/Controllers/ReservationController';
import { CheckInModal } from '@/components/check-in-out/check-in-modal';
import { CheckOutModal } from '@/components/check-in-out/check-out-modal';
import { FrontDeskArrivalsQueue } from '@/components/front-desk/front-desk-arrivals-queue';
import { FrontDeskAttentionQueue } from '@/components/front-desk/front-desk-attention-queue';
import { FrontDeskDeparturesQueue } from '@/components/front-desk/front-desk-departures-queue';
import { FrontDeskFilters } from '@/components/front-desk/front-desk-filters';
import { FrontDeskInHouseQueue } from '@/components/front-desk/front-desk-in-house-queue';
import { FrontDeskMetrics } from '@/components/front-desk/front-desk-metrics';
import { FrontDeskRoomMoveModal } from '@/components/front-desk/front-desk-room-move-modal';
import { RoomRackBoard } from '@/components/front-desk/room-rack-board';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Reservation, Room } from '@/types';

export type RoomRackGuest = {
    id: number;
    first_name: string;
    last_name: string;
    email?: string | null;
    phone?: string | null;
};

export type RoomRackReservation = {
    id: number;
    reservation_number: string;
    status: string;
    check_in_date: string;
    check_out_date: string;
    adults?: number;
    children?: number;
    guest: RoomRackGuest | null;
    total_charges?: number | string;
    total_paid?: number | string;
    remaining_balance?: number | string;
    payment_status?: string;
    can_check_in?: boolean;
};

export type RoomRackItem = {
    id: number;
    room_number: string;
    room_type: string;
    floor: number;
    capacity: number;
    price_per_night: number | string;
    status: 'available' | 'occupied' | 'cleaning' | 'maintenance';
    is_active: boolean;
    is_ready: boolean;
    current_reservation: RoomRackReservation | null;
    today_arrival: RoomRackReservation | null;
    today_departure: RoomRackReservation | null;
    upcoming_reservation: {
        id: number;
        reservation_number: string;
        check_in_date: string;
        check_out_date: string;
        guest_name: string;
    } | null;
};

type Props = {
    today: string;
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
    roomRack: RoomRackItem[];
    arrivals: Reservation[];
    departures: Reservation[];
    inHouse: Reservation[];
    attention: {
        unready_arrivals: Reservation[];
        unsettled_departures: Reservation[];
        overstays: Reservation[];
    };
    availableRoomsForMove: Room[];
    allFloors: number[];
    allRoomTypes: string[];
    canManage: boolean;
    canOverride: boolean;
    filters: {
        search?: string | null;
        floor?: string | number | null;
        room_type?: string | null;
        room_status?: string | null;
        tab?: string;
    };
};

export default function FrontDeskIndex({
    today,
    metrics,
    roomRack,
    arrivals,
    departures,
    inHouse,
    attention,
    availableRoomsForMove,
    allFloors,
    allRoomTypes,
    canManage,
    canOverride = false,
    filters,
}: Props) {
    const [activeTab, setActiveTab] = useState<'rack' | 'arrivals' | 'departures' | 'in_house' | 'attention'>(
        (filters.tab as any) || 'rack',
    );
    const [search, setSearch] = useState(filters.search ?? '');
    const [selectedFloor, setSelectedFloor] = useState(filters.floor ? String(filters.floor) : '');
    const [selectedRoomType, setSelectedRoomType] = useState(filters.room_type ?? '');
    const [selectedStatus, setSelectedStatus] = useState(filters.room_status ?? '');
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Shared modal target states
    const [checkInTarget, setCheckInTarget] = useState<Reservation | null>(null);
    const [checkOutTarget, setCheckOutTarget] = useState<Reservation | null>(null);
    const [moveRoomTarget, setMoveRoomTarget] = useState<Reservation | null>(null);

    // No-Show state
    const [noShowTarget, setNoShowTarget] = useState<Reservation | null>(null);
    const [isMarkingNoShow, setIsMarkingNoShow] = useState(false);
    const [noShowError, setNoShowError] = useState<string | null>(null);

    const formattedDate = useMemo(() => {
        try {
            const d = new Date(`${today.slice(0, 10)}T00:00:00`);
            return d.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
            });
        } catch {
            return today;
        }
    }, [today]);

    function applyFilters(updates: Record<string, string>) {
        const query: Record<string, string> = {};
        if (search) query.search = search;
        if (selectedFloor) query.floor = selectedFloor;
        if (selectedRoomType) query.room_type = selectedRoomType;
        if (selectedStatus) query.room_status = selectedStatus;
        if (activeTab !== 'rack') query.tab = activeTab;

        const merged = { ...query, ...updates };
        Object.keys(merged).forEach((k) => {
            if (!merged[k]) delete merged[k];
        });

        router.get(frontDeskIndex.url(), merged, {
            preserveState: true,
            preserveScroll: true,
        });
    }

    function handleSearchSubmit(e: React.FormEvent) {
        e.preventDefault();
        applyFilters({ search });
    }

    function clearFilters() {
        setSearch('');
        setSelectedFloor('');
        setSelectedRoomType('');
        setSelectedStatus('');
        router.get(
            frontDeskIndex.url(),
            { tab: activeTab },
            {
                preserveState: true,
                preserveScroll: true,
            },
        );
    }

    function handleRefreshBoard() {
        setIsRefreshing(true);
        router.reload({
            only: ['metrics', 'roomRack', 'arrivals', 'departures', 'inHouse', 'attention'],
            onFinish: () => setIsRefreshing(false),
        });
    }

    function handleNoShowSubmit() {
        if (!noShowTarget) return;
        setIsMarkingNoShow(true);
        setNoShowError(null);
        router.patch(
            noShow.url(noShowTarget.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setNoShowTarget(null);
                    setIsMarkingNoShow(false);
                },
                onError: (errs) => {
                    setNoShowError((errs as Record<string, string>).no_show || 'Failed to mark reservation as no-show.');
                    setIsMarkingNoShow(false);
                },
            },
        );
    }

    const totalExceptionsCount =
        attention.unready_arrivals.length +
        attention.unsettled_departures.length +
        attention.overstays.length;

    const hasActiveFilters = Boolean(
        search || selectedFloor || selectedRoomType || selectedStatus,
    );

    return (
        <>
            <Head title="Front Desk & Room Rack - Grandview Hotel & Suites" />

            <PageShell width="wide" className="space-y-6">
                {/* 1. Operations Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        eyebrow="Reception & Operations"
                        title="Front Desk Management"
                        description={`Daily room rack, operational turnover, and guest arrivals for ${formattedDate}.`}
                        actions={
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleRefreshBoard}
                                    disabled={isRefreshing}
                                    className="h-9 gap-1.5 text-xs shadow-2xs"
                                >
                                    <RefreshCw className={cn('size-3.5', isRefreshing && 'animate-spin')} />
                                    <span>{isRefreshing ? 'Refreshing…' : 'Refresh Board'}</span>
                                </Button>

                                {canManage && (
                                    <Button
                                        asChild
                                        size="sm"
                                        className="h-9 gap-1.5 bg-brand-burgundy text-white hover:bg-brand-burgundy-hover shadow-xs"
                                    >
                                        <Link href={createReservation()}>
                                            <Plus className="size-4" />
                                            <span>New Walk-in / Booking</span>
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        }
                    />
                </div>

                {/* 2. Operational Summary Strip */}
                <FrontDeskMetrics metrics={metrics} />

                {/* 3. Operational Navigation Tabs */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-3">
                    <nav aria-label="Front Desk Operational Views" className="flex flex-wrap items-center gap-1.5">
                        {/* Tab: Room Rack */}
                        <Button
                            variant={activeTab === 'rack' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => {
                                setActiveTab('rack');
                                applyFilters({ tab: 'rack' });
                            }}
                            className={cn(
                                'h-9 gap-1.5 text-xs font-medium',
                                activeTab === 'rack'
                                    ? 'bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-2xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <LayoutGrid className="size-3.5" />
                            <span>Room Rack</span>
                            <span
                                className={cn(
                                    'ml-1 rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold',
                                    activeTab === 'rack'
                                        ? 'bg-white/20 text-white'
                                        : 'bg-muted/80 text-muted-foreground',
                                )}
                            >
                                {metrics.rooms_total}
                            </span>
                        </Button>

                        {/* Tab: Today's Arrivals */}
                        <Button
                            variant={activeTab === 'arrivals' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => {
                                setActiveTab('arrivals');
                                applyFilters({ tab: 'arrivals' });
                            }}
                            className={cn(
                                'h-9 gap-1.5 text-xs font-medium',
                                activeTab === 'arrivals'
                                    ? 'bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-2xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <LogIn className="size-3.5" />
                            <span>Today's Arrivals</span>
                            {metrics.arrivals_pending > 0 && (
                                <span
                                    className={cn(
                                        'ml-1 rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold',
                                        activeTab === 'arrivals'
                                            ? 'bg-white/20 text-white'
                                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                                    )}
                                >
                                    {metrics.arrivals_pending}
                                </span>
                            )}
                        </Button>

                        {/* Tab: Today's Departures */}
                        <Button
                            variant={activeTab === 'departures' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => {
                                setActiveTab('departures');
                                applyFilters({ tab: 'departures' });
                            }}
                            className={cn(
                                'h-9 gap-1.5 text-xs font-medium',
                                activeTab === 'departures'
                                    ? 'bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-2xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <LogOut className="size-3.5" />
                            <span>Today's Departures</span>
                            {metrics.departures_pending > 0 && (
                                <span
                                    className={cn(
                                        'ml-1 rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold',
                                        activeTab === 'departures'
                                            ? 'bg-white/20 text-white'
                                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                                    )}
                                >
                                    {metrics.departures_pending}
                                </span>
                            )}
                        </Button>

                        {/* Tab: In-House Guests */}
                        <Button
                            variant={activeTab === 'in_house' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => {
                                setActiveTab('in_house');
                                applyFilters({ tab: 'in_house' });
                            }}
                            className={cn(
                                'h-9 gap-1.5 text-xs font-medium',
                                activeTab === 'in_house'
                                    ? 'bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-2xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Users className="size-3.5" />
                            <span>In-House Guests</span>
                            <span
                                className={cn(
                                    'ml-1 rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold',
                                    activeTab === 'in_house'
                                        ? 'bg-white/20 text-white'
                                        : 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
                                )}
                            >
                                {metrics.in_house_total}
                            </span>
                        </Button>

                        {/* Tab: Attention & Exceptions */}
                        <Button
                            variant={activeTab === 'attention' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => {
                                setActiveTab('attention');
                                applyFilters({ tab: 'attention' });
                            }}
                            className={cn(
                                'h-9 gap-1.5 text-xs font-medium',
                                activeTab === 'attention'
                                    ? 'bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-2xs'
                                    : totalExceptionsCount > 0
                                      ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                      : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <AlertTriangle className="size-3.5" />
                            <span>Attention &amp; Exceptions</span>
                            {totalExceptionsCount > 0 && (
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        'ml-1 border-amber-500/40 text-[10px] px-1.5 py-0',
                                        activeTab === 'attention'
                                            ? 'bg-white/20 text-white border-white/30'
                                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                                    )}
                                >
                                    {totalExceptionsCount}
                                </Badge>
                            )}
                        </Button>
                    </nav>
                </div>

                {/* 4. Search & Operational Filter Bar */}
                <FrontDeskFilters
                    search={search}
                    onSearchChange={setSearch}
                    onSearchSubmit={handleSearchSubmit}
                    selectedFloor={selectedFloor}
                    onFloorChange={(val) => {
                        setSelectedFloor(val);
                        applyFilters({ floor: val });
                    }}
                    allFloors={allFloors}
                    selectedRoomType={selectedRoomType}
                    onRoomTypeChange={(val) => {
                        setSelectedRoomType(val);
                        applyFilters({ room_type: val });
                    }}
                    allRoomTypes={allRoomTypes}
                    selectedStatus={selectedStatus}
                    onStatusChange={(val) => {
                        setSelectedStatus(val);
                        applyFilters({ room_status: val });
                    }}
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={clearFilters}
                />

                {/* 5. Tab Views */}
                {activeTab === 'rack' && (
                    <div className="space-y-4">
                        {/* Floor Quick Navigation Strip */}
                        {allFloors && allFloors.length > 0 && (
                            <nav
                                aria-label="Floor quick navigation"
                                className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs"
                            >
                                <span className="text-muted-foreground mr-1.5 font-semibold shrink-0 uppercase tracking-wider text-[10px]">
                                    Floor:
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedFloor('');
                                        applyFilters({ floor: '' });
                                    }}
                                    aria-pressed={!selectedFloor}
                                    className={cn(
                                        'px-3 py-1.5 rounded-lg transition-all font-medium shrink-0 text-xs cursor-pointer',
                                        !selectedFloor
                                            ? 'bg-brand-burgundy text-white shadow-2xs font-semibold'
                                            : 'bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted/60',
                                    )}
                                >
                                    All Floors
                                </button>
                                {[...allFloors]
                                    .sort((a, b) => Number(a) - Number(b))
                                    .map((floor) => {
                                        const isSelected = selectedFloor === String(floor);
                                        return (
                                            <button
                                                key={floor}
                                                type="button"
                                                onClick={() => {
                                                    const next = isSelected ? '' : String(floor);
                                                    setSelectedFloor(next);
                                                    applyFilters({ floor: next });
                                                }}
                                                aria-pressed={isSelected}
                                                className={cn(
                                                    'px-3 py-1.5 rounded-lg transition-all font-medium shrink-0 text-xs cursor-pointer',
                                                    isSelected
                                                        ? 'bg-brand-burgundy text-white shadow-2xs font-semibold'
                                                        : 'bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted/60',
                                                )}
                                            >
                                                Floor {floor}
                                            </button>
                                        );
                                    })}
                            </nav>
                        )}

                        <RoomRackBoard
                            rooms={roomRack}
                            canManage={canManage}
                            onCheckIn={(res) => setCheckInTarget(res as any)}
                            onCheckOut={(res) => setCheckOutTarget(res as any)}
                            onMoveRoom={(room) => {
                                if (room.current_reservation) {
                                    setMoveRoomTarget(room.current_reservation as any);
                                }
                            }}
                            onResetFilters={clearFilters}
                        />
                    </div>
                )}

                {activeTab === 'arrivals' && (
                    <FrontDeskArrivalsQueue
                        arrivals={arrivals}
                        onCheckIn={(res) => setCheckInTarget(res)}
                        onNoShow={(res) => {
                            setNoShowTarget(res);
                            setNoShowError(null);
                        }}
                    />
                )}

                {activeTab === 'departures' && (
                    <FrontDeskDeparturesQueue
                        departures={departures}
                        onCheckOut={(res) => setCheckOutTarget(res)}
                    />
                )}

                {activeTab === 'in_house' && (
                    <FrontDeskInHouseQueue
                        inHouse={inHouse}
                        canManage={canManage}
                        onMoveRoom={(res) => setMoveRoomTarget(res)}
                        onCheckOut={(res) => setCheckOutTarget(res)}
                    />
                )}

                {activeTab === 'attention' && (
                    <FrontDeskAttentionQueue
                        attention={attention}
                        onCheckOut={(res) => setCheckOutTarget(res)}
                    />
                )}

                {/* 6. Shared Reception Modals */}
                <CheckInModal
                    reservation={checkInTarget}
                    open={!!checkInTarget}
                    onClose={() => setCheckInTarget(null)}
                    onSuccess={() => setCheckInTarget(null)}
                />

                <CheckOutModal
                    reservation={checkOutTarget as any}
                    canOverride={canOverride}
                    open={!!checkOutTarget}
                    onClose={() => setCheckOutTarget(null)}
                    onSuccess={() => setCheckOutTarget(null)}
                />

                <FrontDeskRoomMoveModal
                    target={moveRoomTarget}
                    availableRooms={availableRoomsForMove}
                    open={!!moveRoomTarget}
                    onClose={() => setMoveRoomTarget(null)}
                />

                {/* Mark No-Show Modal */}
                <Dialog open={!!noShowTarget} onOpenChange={(open) => !open && setNoShowTarget(null)}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="font-serif text-lg">Mark Reservation as No-Show</DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Are you sure you want to mark reservation <strong>{noShowTarget?.reservation_number}</strong> as No-Show? This releases future room occupancy.
                            </DialogDescription>
                        </DialogHeader>

                        {noShowError && (
                            <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
                                {noShowError}
                            </div>
                        )}

                        <DialogFooter className="mt-4 gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setNoShowTarget(null)}
                                disabled={isMarkingNoShow}
                            >
                                Cancel
                            </Button>
                            <Button
                                size="sm"
                                onClick={handleNoShowSubmit}
                                disabled={isMarkingNoShow}
                                className="bg-destructive hover:bg-destructive/90 text-white gap-1"
                            >
                                {isMarkingNoShow && <Loader2 className="size-3.5 animate-spin" />}
                                Confirm No-Show
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </>
    );
}

FrontDeskIndex.layout = {
    breadcrumbs: [{ title: 'Front Desk & Room Rack', href: FrontDeskController.index() }],
};
