import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    AlertTriangle,
    BedDouble,
    CheckCircle2,
    Clock,
    Loader2,
    RefreshCw,
    Search,
    ShieldAlert,
    Sparkles,
    User,
    Wrench,
    X,
} from 'lucide-react';
import { useState } from 'react';
import HousekeepingController, {
    index,
    updateStatus,
} from '@/actions/App/Http/Controllers/HousekeepingController';
import Heading from '@/components/heading';
import { NativeSelect } from '@/components/native-select';
import { PageShell } from '@/components/page-shell';
import { RoomStatusBadge } from '@/components/room-status-badge';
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
import { Input } from '@/components/ui/input';
import { titleize } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { RoomStatus, RoomType } from '@/types';

type HousekeepingRoom = {
    id: number;
    room_number: string;
    room_type: RoomType;
    floor: number;
    capacity: number;
    price_per_night: number;
    status: RoomStatus;
    is_active: boolean;
    updated_at: string | null;
    last_checkout: {
        guest_name: string;
        checked_out_at: string | null;
        reservation_number: string;
    } | null;
    current_occupant: {
        guest_name: string;
        check_out_date: string | null;
        reservation_number: string;
    } | null;
};

type HousekeepingMetrics = {
    total: number;
    cleaning: number;
    available: number;
    occupied: number;
    maintenance: number;
};

type Props = {
    rooms: HousekeepingRoom[];
    metrics: HousekeepingMetrics;
    floors: number[];
    roomTypes: string[];
    filters: {
        status?: string;
        floor?: number;
        room_type?: string;
        search?: string;
    };
    canManage: boolean;
};

const formatCompactTimestamp = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
        const d = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - d.getTime();
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

        if (diffMins >= 0 && diffMins < 1) {
            return 'Just now';
        }
        if (diffMins >= 1 && diffMins < 60) {
            return `${diffMins}m ago`;
        }
        if (diffHours >= 1 && diffHours < 24) {
            return `${diffHours}h ago`;
        }

        const isToday = d.toDateString() === now.toDateString();
        const timeStr = d.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });

        if (isToday) {
            return `Today, ${timeStr}`;
        }

        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);
        if (d.toDateString() === yesterday.toDateString()) {
            return `Yesterday, ${timeStr}`;
        }

        return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    } catch {
        return dateStr;
    }
};

const formatDateOnly = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
        const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
        return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    } catch {
        return dateStr;
    }
};

export default function HousekeepingIndex({
    rooms,
    metrics,
    floors,
    roomTypes,
    filters,
    canManage,
}: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [floorFilter, setFloorFilter] = useState<string>(
        filters.floor !== undefined ? String(filters.floor) : '',
    );
    const [roomTypeFilter, setRoomTypeFilter] = useState(filters.room_type ?? '');
    const [isSearching, setIsSearching] = useState(false);

    // Track room currently being updated inline
    const [updatingRoomId, setUpdatingRoomId] = useState<number | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    // Maintenance dialog target (consequential action)
    const [maintenanceDialogRoom, setMaintenanceDialogRoom] = useState<HousekeepingRoom | null>(null);
    const [isSettingMaintenance, setIsSettingMaintenance] = useState(false);

    function applyFilters(overrides: {
        search?: string;
        status?: string;
        floor?: string;
        room_type?: string;
    } = {}) {
        setIsSearching(true);
        const nextSearch = overrides.search !== undefined ? overrides.search : search;
        const nextStatus = overrides.status !== undefined ? overrides.status : statusFilter;
        const nextFloor = overrides.floor !== undefined ? overrides.floor : floorFilter;
        const nextRoomType = overrides.room_type !== undefined ? overrides.room_type : roomTypeFilter;

        const query: Record<string, string> = {};
        if (nextSearch.trim()) query.search = nextSearch.trim();
        if (nextStatus) query.status = nextStatus;
        if (nextFloor) query.floor = nextFloor;
        if (nextRoomType) query.room_type = nextRoomType;

        router.get(index.url({ query }), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    function clearFilters() {
        setSearch('');
        setStatusFilter('');
        setFloorFilter('');
        setRoomTypeFilter('');
        router.get(index.url(), {}, { preserveState: true, replace: true });
    }

    // Direct one-click status transition (no blocking dialog for routine actions)
    function handleDirectStatusUpdate(room: HousekeepingRoom, newStatus: RoomStatus) {
        setUpdatingRoomId(room.id);
        setActionError(null);

        router.patch(
            updateStatus.url(room.id),
            { status: newStatus },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    setUpdatingRoomId(null);
                },
                onError: (errors) => {
                    setActionError(errors.status || errors.general || `Failed to update Room ${room.room_number}.`);
                    setUpdatingRoomId(null);
                },
            },
        );
    }

    function handleConfirmMaintenance() {
        if (!maintenanceDialogRoom) return;

        setIsSettingMaintenance(true);
        setActionError(null);

        router.patch(
            updateStatus.url(maintenanceDialogRoom.id),
            { status: 'maintenance' },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    setMaintenanceDialogRoom(null);
                    setIsSettingMaintenance(false);
                },
                onError: (errors) => {
                    setActionError(errors.status || errors.general || 'Failed to place room in maintenance.');
                    setIsSettingMaintenance(false);
                },
            },
        );
    }

    const hasActiveFilters = Boolean(
        filters.search || filters.status || filters.floor !== undefined || filters.room_type,
    );

    return (
        <>
            <Head title="Housekeeping Board" />

            <PageShell width="wide" className="space-y-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        eyebrow="Operations"
                        title="Housekeeping Board"
                        description="Real-time room cleanliness, checkout turnover, and readiness workflow."
                    />
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.reload({ only: ['rooms', 'metrics'] })}
                            disabled={isSearching}
                            className="gap-1.5"
                        >
                            <RefreshCw className={`size-3.5 ${isSearching ? 'animate-spin' : ''}`} />
                            Refresh Board
                        </Button>
                    </div>
                </div>

                {/* Operational Error Alert if any */}
                {actionError && (
                    <div className="flex items-center justify-between rounded-xl border border-destructive/25 bg-destructive/10 p-3.5 text-xs text-destructive">
                        <div className="flex items-center gap-2">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{actionError}</span>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setActionError(null)}
                            className="h-6 px-1.5 text-destructive hover:bg-destructive/10"
                        >
                            <X className="size-3.5" />
                        </Button>
                    </div>
                )}

                {/* 1. Compact Operational Filter Strip */}
                <div className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
                    <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-5 sm:divide-y-0 sm:divide-x">
                        {/* Needs Cleaning */}
                        <button
                            type="button"
                            onClick={() => {
                                const next = statusFilter === 'cleaning' ? '' : 'cleaning';
                                setStatusFilter(next);
                                applyFilters({ status: next });
                            }}
                            aria-pressed={statusFilter === 'cleaning'}
                            aria-label={`Filter by Needs Cleaning rooms (${metrics.cleaning})`}
                            className={`p-3 text-left transition-colors flex flex-col justify-between ${
                                statusFilter === 'cleaning'
                                    ? 'bg-amber-500/15 border-l-2 border-l-amber-600 sm:border-l-0 sm:border-t-2 sm:border-t-amber-600'
                                    : 'hover:bg-muted/40'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Needs Cleaning
                                </span>
                                <Sparkles className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            </div>
                            <div className="mt-1.5 flex items-baseline gap-1.5">
                                <span className="font-serif text-xl font-bold text-amber-700 dark:text-amber-400">
                                    {metrics.cleaning}
                                </span>
                                {metrics.cleaning > 0 && (
                                    <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                        Priority
                                    </span>
                                )}
                            </div>
                        </button>

                        {/* Clean & Ready */}
                        <button
                            type="button"
                            onClick={() => {
                                const next = statusFilter === 'available' ? '' : 'available';
                                setStatusFilter(next);
                                applyFilters({ status: next });
                            }}
                            aria-pressed={statusFilter === 'available'}
                            aria-label={`Filter by Clean and Ready rooms (${metrics.available})`}
                            className={`p-3 text-left transition-colors flex flex-col justify-between ${
                                statusFilter === 'available'
                                    ? 'bg-brand-success/15 border-l-2 border-l-brand-success sm:border-l-0 sm:border-t-2 sm:border-t-brand-success'
                                    : 'hover:bg-muted/40'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Clean & Ready
                                </span>
                                <CheckCircle2 className="size-3.5 text-brand-success shrink-0" />
                            </div>
                            <div className="mt-1.5 flex items-baseline gap-1.5">
                                <span className="font-serif text-xl font-bold text-brand-success">
                                    {metrics.available}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                    / {metrics.total}
                                </span>
                            </div>
                        </button>

                        {/* In-House Occupied */}
                        <button
                            type="button"
                            onClick={() => {
                                const next = statusFilter === 'occupied' ? '' : 'occupied';
                                setStatusFilter(next);
                                applyFilters({ status: next });
                            }}
                            aria-pressed={statusFilter === 'occupied'}
                            aria-label={`Filter by In-House Occupied rooms (${metrics.occupied})`}
                            className={`p-3 text-left transition-colors flex flex-col justify-between ${
                                statusFilter === 'occupied'
                                    ? 'bg-blue-500/15 border-l-2 border-l-blue-600 sm:border-l-0 sm:border-t-2 sm:border-t-blue-600'
                                    : 'hover:bg-muted/40'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    In-House Occupied
                                </span>
                                <User className="size-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            </div>
                            <div className="mt-1.5 flex items-baseline gap-1.5">
                                <span className="font-serif text-xl font-bold text-blue-700 dark:text-blue-300">
                                    {metrics.occupied}
                                </span>
                                <span className="text-[10px] text-muted-foreground">Stay active</span>
                            </div>
                        </button>

                        {/* Maintenance Out */}
                        <button
                            type="button"
                            onClick={() => {
                                const next = statusFilter === 'maintenance' ? '' : 'maintenance';
                                setStatusFilter(next);
                                applyFilters({ status: next });
                            }}
                            aria-pressed={statusFilter === 'maintenance'}
                            aria-label={`Filter by Maintenance Out rooms (${metrics.maintenance})`}
                            className={`p-3 text-left transition-colors flex flex-col justify-between ${
                                statusFilter === 'maintenance'
                                    ? 'bg-destructive/15 border-l-2 border-l-destructive sm:border-l-0 sm:border-t-2 sm:border-t-destructive'
                                    : 'hover:bg-muted/40'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Maintenance Out
                                </span>
                                <Wrench className="size-3.5 text-destructive shrink-0" />
                            </div>
                            <div className="mt-1.5 flex items-baseline gap-1.5">
                                <span className="font-serif text-xl font-bold text-destructive">
                                    {metrics.maintenance}
                                </span>
                                {metrics.maintenance > 0 && (
                                    <span className="text-[10px] font-semibold text-destructive">
                                        Locked
                                    </span>
                                )}
                            </div>
                        </button>

                        {/* Total Rooms */}
                        <div className="col-span-2 sm:col-span-1 p-3 flex flex-col justify-between bg-muted/15">
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Total Rooms
                                </span>
                                <BedDouble className="size-3.5 text-muted-foreground shrink-0" />
                            </div>
                            <div className="mt-1.5 flex items-baseline gap-1.5">
                                <span className="font-serif text-xl font-bold text-foreground">
                                    {metrics.total}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                    {metrics.total > 0 ? Math.round((metrics.available / metrics.total) * 100) : 0}% ready
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 2. Search & Filtering Bar */}
                <div className="rounded-xl border border-border bg-card p-3 sm:p-4 shadow-2xs flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative min-w-0 flex-1">
                        <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
                        <Input
                            className="pl-9 h-9 text-xs"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    applyFilters();
                                }
                            }}
                            placeholder="Search room number or previous guest…"
                            aria-label="Search housekeeping board"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <NativeSelect
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                applyFilters({ status: e.target.value });
                            }}
                            className="h-9 w-36 text-xs"
                            aria-label="Filter by status"
                        >
                            <option value="">All Statuses</option>
                            <option value="cleaning">Cleaning</option>
                            <option value="available">Available (Clean)</option>
                            <option value="occupied">Occupied</option>
                            <option value="maintenance">Maintenance</option>
                        </NativeSelect>

                        <NativeSelect
                            value={floorFilter}
                            onChange={(e) => {
                                setFloorFilter(e.target.value);
                                applyFilters({ floor: e.target.value });
                            }}
                            className="h-9 w-28 text-xs"
                            aria-label="Filter by floor"
                        >
                            <option value="">All Floors</option>
                            {floors.map((fl) => (
                                <option key={fl} value={fl}>
                                    Floor {fl}
                                </option>
                            ))}
                        </NativeSelect>

                        <NativeSelect
                            value={roomTypeFilter}
                            onChange={(e) => {
                                setRoomTypeFilter(e.target.value);
                                applyFilters({ room_type: e.target.value });
                            }}
                            className="h-9 w-32 text-xs"
                            aria-label="Filter by room type"
                        >
                            <option value="">All Types</option>
                            {roomTypes.map((rt) => (
                                <option key={rt} value={rt}>
                                    {titleize(rt)}
                                </option>
                            ))}
                        </NativeSelect>

                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => applyFilters()}
                            disabled={isSearching}
                            className="h-9 text-xs"
                        >
                            Filter
                        </Button>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={clearFilters}
                                className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
                            >
                                <X className="size-3.5 mr-1" /> Clear
                            </Button>
                        )}
                    </div>
                </div>

                {/* 3. Housekeeping Board Table */}
                <div className={cn('rounded-xl border border-border bg-card overflow-hidden shadow-2xs transition-opacity duration-150', isSearching && 'opacity-60 pointer-events-none')}>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Room</th>
                                    <th className="px-4 py-3">Type</th>
                                    <th className="px-4 py-3">Floor</th>
                                    <th className="px-4 py-3">Current Status</th>
                                    <th className="px-4 py-3">Checkout / Turnover Context</th>
                                    <th className="px-4 py-3">Last Updated</th>
                                    {canManage && (
                                        <th className="px-4 py-3 text-right">Housekeeping Action</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {rooms.length === 0 ? (
                                    <tr>
                                        <td colSpan={canManage ? 7 : 6} className="px-4 py-12 text-center text-muted-foreground">
                                            No rooms found matching the current search or filters.
                                        </td>
                                    </tr>
                                ) : (
                                    rooms.map((room) => {
                                        const isCleaning = room.status === 'cleaning';
                                        const isAvailable = room.status === 'available';
                                        const isOccupied = room.status === 'occupied';
                                        const isMaintenance = room.status === 'maintenance';
                                        const isUpdating = updatingRoomId === room.id;

                                        return (
                                            <tr
                                                key={room.id}
                                                className={`transition-colors hover:bg-muted/20 ${
                                                    isCleaning ? 'bg-amber-500/[0.04]' : ''
                                                }`}
                                            >
                                                {/* Room Number & Capacity */}
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-serif font-bold text-sm text-foreground">
                                                            {room.room_number}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground">
                                                            ({room.capacity}p)
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Type */}
                                                <td className="px-4 py-3 font-medium text-foreground">
                                                    {titleize(room.room_type)}
                                                </td>

                                                {/* Floor */}
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    Floor {room.floor}
                                                </td>

                                                {/* Status Badge */}
                                                <td className="px-4 py-3">
                                                    <RoomStatusBadge status={room.status} />
                                                </td>

                                                {/* Turnover / Occupant Context */}
                                                <td className="px-4 py-3">
                                                    {isCleaning && room.last_checkout ? (
                                                        <div className="space-y-0.5">
                                                            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                                                                Departed: {formatCompactTimestamp(room.last_checkout.checked_out_at)}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                Prior: {room.last_checkout.guest_name}{' '}
                                                                <span className="font-mono text-[10px]">
                                                                    ({room.last_checkout.reservation_number})
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ) : isOccupied && room.current_occupant ? (
                                                        <div className="space-y-0.5">
                                                            <div className="text-xs font-semibold text-brand-burgundy dark:text-rose-400">
                                                                {room.current_occupant.guest_name}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                Checkout: {formatDateOnly(room.current_occupant.check_out_date)}
                                                            </div>
                                                        </div>
                                                    ) : isMaintenance ? (
                                                        <div className="flex items-center gap-1.5 text-xs text-destructive">
                                                            <ShieldAlert className="size-3.5 shrink-0" />
                                                            <span>Room out of service (Maintenance lock)</span>
                                                        </div>
                                                    ) : (
                                                        <div className="text-[11px] text-brand-success font-medium flex items-center gap-1">
                                                            <CheckCircle2 className="size-3" />
                                                            Clean & Ready for reception check-in
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Last Updated */}
                                                <td className="px-4 py-3 text-muted-foreground text-[11px]">
                                                    {formatCompactTimestamp(room.updated_at)}
                                                </td>

                                                {/* Direct Action */}
                                                {canManage && (
                                                    <td className="px-4 py-3 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            {/* Routine Cleaning Turnover -> Mark Clean & Ready directly! */}
                                                            {isCleaning && (
                                                                <Button
                                                                    size="sm"
                                                                    disabled={isUpdating}
                                                                    onClick={() => handleDirectStatusUpdate(room, 'available')}
                                                                    className="h-7 text-xs px-2.5 gap-1 bg-brand-success hover:bg-emerald-700 text-white"
                                                                    title="Mark room as clean, inspected, and ready for guests"
                                                                >
                                                                    {isUpdating ? (
                                                                        <Loader2 className="size-3 animate-spin" />
                                                                    ) : (
                                                                        <CheckCircle2 className="size-3" />
                                                                    )}
                                                                    Mark Clean & Ready
                                                                </Button>
                                                            )}

                                                            {/* Routine Available -> Send to Cleaning */}
                                                            {isAvailable && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    disabled={isUpdating}
                                                                    onClick={() => handleDirectStatusUpdate(room, 'cleaning')}
                                                                    className="h-7 text-xs px-2 text-muted-foreground hover:text-amber-700 hover:border-amber-500/40"
                                                                    title="Transition room to cleaning status"
                                                                >
                                                                    {isUpdating ? (
                                                                        <Loader2 className="size-3 animate-spin" />
                                                                    ) : (
                                                                        <Sparkles className="size-3 text-amber-600 mr-1" />
                                                                    )}
                                                                    Send to Cleaning
                                                                </Button>
                                                            )}

                                                            {/* Maintenance unlock */}
                                                            {isMaintenance && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    disabled={isUpdating}
                                                                    onClick={() => handleDirectStatusUpdate(room, 'cleaning')}
                                                                    className="h-7 text-xs px-2 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10"
                                                                >
                                                                    Release to Cleaning
                                                                </Button>
                                                            )}

                                                            {/* Consequential action: Put into maintenance lock */}
                                                            {!isOccupied && !isMaintenance && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    disabled={isUpdating}
                                                                    onClick={() => setMaintenanceDialogRoom(room)}
                                                                    className="h-7 px-1.5 text-muted-foreground hover:text-destructive"
                                                                    title="Place room under maintenance lock"
                                                                >
                                                                    <Wrench className="size-3" />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Maintenance Confirmation Dialog (for consequential status change) */}
                <Dialog
                    open={!!maintenanceDialogRoom}
                    onOpenChange={(open) => !open && setMaintenanceDialogRoom(null)}
                >
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="font-serif text-lg">Lock Room for Maintenance</DialogTitle>
                            <DialogDescription className="text-xs">
                                Placing Room <strong>{maintenanceDialogRoom?.room_number}</strong> into maintenance will take it off-market and prevent front desk check-in.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
                            <AlertTriangle className="size-4 shrink-0" />
                            <span>Room inventory will reflect out-of-service until maintenance is cleared.</span>
                        </div>

                        <DialogFooter className="mt-4 gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setMaintenanceDialogRoom(null)}
                                disabled={isSettingMaintenance}
                            >
                                Cancel
                            </Button>
                            <Button
                                size="sm"
                                onClick={handleConfirmMaintenance}
                                disabled={isSettingMaintenance}
                                className="bg-destructive hover:bg-destructive/90 text-white gap-1"
                            >
                                {isSettingMaintenance && <Loader2 className="size-3.5 animate-spin" />}
                                Confirm Maintenance Lock
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </>
    );
}

HousekeepingIndex.layout = {
    breadcrumbs: [{ title: 'Housekeeping', href: HousekeepingController.index() }],
};
