import { Head, Link, router } from '@inertiajs/react';
import {
    BedDouble,
    ChevronLeft,
    ChevronRight,
    Edit3,
    Filter,
    Plus,
    RotateCcw,
    Search,
    User,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import RoomController, {
    create,
    edit,
    index,
} from '@/actions/App/Http/Controllers/RoomController';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import ReservationController from '@/actions/App/Http/Controllers/ReservationController';
import { EmptyState } from '@/components/empty-state';
import Heading from '@/components/heading';
import { NativeSelect } from '@/components/native-select';
import { PageShell } from '@/components/page-shell';
import RoomImage from '@/components/room-image';
import { RoomStatusBadge } from '@/components/room-status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency, titleize } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Room, RoomStatus, RoomType } from '@/types';

type Props = {
    rooms: PaginatedRooms;
    filters: RoomFilters;
    roomTypes: RoomType[];
    statuses: RoomStatus[];
    canManage: boolean;
    isCustomer: boolean;
    dates: { check_in_date: string; check_out_date: string };
};

type RoomFilters = {
    search?: string;
    room_type?: RoomType;
    status?: RoomStatus;
    active?: boolean | string;
    check_in_date?: string;
    check_out_date?: string;
};

type PaginatedRooms = {
    data: Room[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    total: number;
    from?: number;
    to?: number;
    per_page?: number;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

function bookingHref(roomId: number, dates: Props['dates']) {
    return CustomerBookingController.create.url({
        query: { ...dates, room_id: roomId },
    });
}

function formatDate(dateStr?: string | null) {
    if (!dateStr) return '—';

    return new Date(`${dateStr.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

export default function Rooms({
    rooms,
    filters,
    roomTypes,
    statuses,
    canManage,
    isCustomer,
    dates,
}: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [selectedType, setSelectedType] = useState<string>(filters.room_type ?? '');
    const [selectedStatus, setSelectedStatus] = useState<string>(filters.status ?? '');
    const [selectedActive, setSelectedActive] = useState<string>(
        filters.active === undefined ? '' : String(filters.active),
    );

    const hasActiveFilters = Boolean(
        filters.search || filters.room_type || filters.status || filters.active !== undefined,
    );

    function applyFilters(overrides: Partial<RoomFilters> = {}) {
        const merged: RoomFilters = {
            search: search.trim() ? search.trim() : undefined,
            room_type: selectedType ? (selectedType as RoomType) : undefined,
            status: selectedStatus ? (selectedStatus as RoomStatus) : undefined,
            active: selectedActive !== '' ? selectedActive : undefined,
            ...overrides,
        };

        const query: Record<string, string> = {};
        if (merged.search) query.search = merged.search;
        if (merged.room_type) query.room_type = merged.room_type;
        if (merged.status) query.status = merged.status;
        if (merged.active !== undefined) query.active = String(merged.active);
        if (merged.check_in_date) query.check_in_date = merged.check_in_date;
        if (merged.check_out_date) query.check_out_date = merged.check_out_date;

        router.get(index.url({ query }), {}, { preserveState: true, replace: true });
    }

    function resetFilters() {
        setSearch('');
        setSelectedType('');
        setSelectedStatus('');
        setSelectedActive('');
        router.get(index.url(), {}, { preserveState: true, replace: true });
    }

    return (
        <>
            <Head title={isCustomer ? 'Rooms & Suites - Grandview Hotel & Suites' : 'Rooms Management - Grandview Hotel & Suites'} />

            <PageShell>
                <div className="flex flex-col gap-6">
                    {/* Page Header */}
                    <Heading
                        eyebrow={isCustomer ? 'Accommodations' : 'Operations'}
                        title={isCustomer ? 'Rooms & Suites' : 'Rooms Management'}
                        description={
                            isCustomer
                                ? 'Choose an exquisite room or suite for your stay. Rates shown are nightly.'
                                : 'Comprehensive hotel room inventory, rates, occupancy status, and current reservations.'
                        }
                        actions={
                            canManage && !isCustomer ? (
                                <Button
                                    asChild
                                    className="h-9 gap-1.5 bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-xs"
                                >
                                    <Link href={create()}>
                                        <Plus className="size-4" />
                                        <span>Add Room</span>
                                    </Link>
                                </Button>
                            ) : undefined
                        }
                    />

                    {/* Staff Operations Search & Filter Toolbar */}
                    {!isCustomer && (
                        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
                            <form
                                className="flex flex-col gap-3 lg:flex-row lg:items-center"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    applyFilters();
                                }}
                            >
                                {/* Search Bar */}
                                <div className="relative min-w-0 flex-1">
                                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        name="search"
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search by room number…"
                                        className="h-10 pl-9 pr-9 text-xs sm:text-sm bg-card w-full"
                                        aria-label="Search rooms by number"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearch('');
                                                applyFilters({ search: undefined });
                                            }}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                            title="Clear search text"
                                            aria-label="Clear search input"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    )}
                                </div>

                                {/* Filters Row */}
                                <div className="flex flex-wrap items-center gap-2.5">
                                    {/* Status Filter */}
                                    <NativeSelect
                                        aria-label="Filter by room status"
                                        className="h-10 w-full sm:w-40 text-xs sm:text-sm bg-card flex-1 sm:flex-none"
                                        value={selectedStatus}
                                        onChange={(event) => {
                                            const val = event.target.value;
                                            setSelectedStatus(val);
                                            applyFilters({ status: val ? (val as RoomStatus) : undefined });
                                        }}
                                    >
                                        <option value="">All statuses</option>
                                        {statuses.map((status) => (
                                            <option key={status} value={status}>
                                                {titleize(status)}
                                            </option>
                                        ))}
                                    </NativeSelect>

                                    {/* Room Type Filter */}
                                    <NativeSelect
                                        aria-label="Filter by room type"
                                        className="h-10 w-full sm:w-40 text-xs sm:text-sm bg-card flex-1 sm:flex-none"
                                        value={selectedType}
                                        onChange={(event) => {
                                            const val = event.target.value;
                                            setSelectedType(val);
                                            applyFilters({ room_type: val ? (val as RoomType) : undefined });
                                        }}
                                    >
                                        <option value="">All types</option>
                                        {roomTypes.map((type) => (
                                            <option key={type} value={type}>
                                                {titleize(type)}
                                            </option>
                                        ))}
                                    </NativeSelect>

                                    {/* Active State Filter */}
                                    <NativeSelect
                                        aria-label="Filter by active state"
                                        className="h-10 w-full sm:w-36 text-xs sm:text-sm bg-card flex-1 sm:flex-none"
                                        value={selectedActive}
                                        onChange={(event) => {
                                            const val = event.target.value;
                                            setSelectedActive(val);
                                            applyFilters({ active: val !== '' ? val : undefined });
                                        }}
                                    >
                                        <option value="">All states</option>
                                        <option value="1">Active</option>
                                        <option value="0">Inactive</option>
                                    </NativeSelect>

                                    {/* Action Buttons */}
                                    <Button
                                        type="submit"
                                        variant="outline"
                                        size="sm"
                                        className="h-10 px-4 text-xs sm:text-sm gap-1.5"
                                    >
                                        <Filter className="size-3.5" />
                                        <span>Filter</span>
                                    </Button>

                                    {hasActiveFilters && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-10 px-3 text-xs sm:text-sm text-muted-foreground hover:text-foreground gap-1.5"
                                            title="Reset all active filters"
                                        >
                                            <RotateCcw className="size-3.5" />
                                            <span className="hidden sm:inline">Reset</span>
                                        </Button>
                                    )}
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Content Section */}
                    {rooms.data.length === 0 ? (
                        <div className="rounded-xl border border-border bg-card p-10 shadow-xs">
                            <EmptyState
                                title="No rooms found"
                                description={
                                    hasActiveFilters
                                        ? 'No rooms match your active search or filter parameters. Try adjusting your criteria.'
                                        : canManage
                                          ? 'No rooms have been added to the hotel inventory yet.'
                                          : 'No rooms are currently available in the directory.'
                                }
                                action={
                                    hasActiveFilters ? (
                                        <Button variant="outline" onClick={resetFilters} className="gap-1.5">
                                            <RotateCcw className="size-3.5" />
                                            Reset Filters
                                        </Button>
                                    ) : canManage && !isCustomer ? (
                                        <Button asChild className="bg-brand-burgundy text-white hover:bg-brand-burgundy/90">
                                            <Link href={create()}>Add Room</Link>
                                        </Button>
                                    ) : undefined
                                }
                            />
                        </div>
                    ) : isCustomer ? (
                        /* Customer Accommodations View */
                        <div className="space-y-6">
                            {/* Interactive Stay Dates Bar */}
                            <form
                                className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    const formData = new FormData(event.currentTarget);
                                    const checkIn = formData.get('check_in_date') as string;
                                    const checkOut = formData.get('check_out_date') as string;
                                    const roomType = formData.get('room_type') as RoomType;
                                    applyFilters({
                                        check_in_date: checkIn || undefined,
                                        check_out_date: checkOut || undefined,
                                        room_type: roomType || undefined,
                                    });
                                }}
                            >
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                                    <div className="grid gap-3 sm:grid-cols-3 flex-1">
                                        <div>
                                            <label className="text-[10px] font-semibold uppercase tracking-wider text-brand-burgundy dark:text-[#C8A96B]">
                                                Check-in Date
                                            </label>
                                            <Input
                                                type="date"
                                                name="check_in_date"
                                                defaultValue={dates.check_in_date}
                                                min={new Date().toISOString().split('T')[0]}
                                                className="mt-1 h-10 bg-card text-xs sm:text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-semibold uppercase tracking-wider text-brand-burgundy dark:text-[#C8A96B]">
                                                Check-out Date
                                            </label>
                                            <Input
                                                type="date"
                                                name="check_out_date"
                                                defaultValue={dates.check_out_date}
                                                min={dates.check_in_date}
                                                className="mt-1 h-10 bg-card text-xs sm:text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                Room Category
                                            </label>
                                            <NativeSelect
                                                name="room_type"
                                                defaultValue={filters.room_type ?? ''}
                                                className="mt-1 h-10 bg-card text-xs sm:text-sm"
                                            >
                                                <option value="">All Categories</option>
                                                {roomTypes.map((type) => (
                                                    <option key={type} value={type}>
                                                        {titleize(type)}
                                                    </option>
                                                ))}
                                            </NativeSelect>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <span className="text-xs text-muted-foreground">
                                            {rooms.total} {rooms.total === 1 ? 'room' : 'rooms'} matching
                                        </span>
                                        <Button
                                            type="submit"
                                            size="sm"
                                            className="h-10 bg-brand-burgundy text-white hover:bg-brand-burgundy-hover"
                                        >
                                            Check Availability
                                        </Button>
                                    </div>
                                </div>
                            </form>

                            {/* Customer Room Cards Grid */}
                            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {rooms.data.map((room) => (
                                    <article
                                        key={room.id}
                                        className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
                                    >
                                        {/* Image Header */}
                                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted/40">
                                            <RoomImage
                                                src={room.image_url}
                                                alt={`Room ${room.room_number}`}
                                                interactive
                                                className="h-full w-full rounded-none object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-70" />

                                            {/* Badges */}
                                            <div className="absolute top-3 left-3">
                                                <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-white backdrop-blur-md uppercase">
                                                    Floor {room.floor}
                                                </span>
                                            </div>

                                            <div className="absolute top-3 right-3">
                                                <span className="rounded-full bg-card/95 px-3 py-1 text-[11px] font-semibold text-foreground shadow-xs backdrop-blur-md">
                                                    Room {room.room_number}
                                                </span>
                                            </div>

                                            <div className="absolute bottom-3 right-3">
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-xs border',
                                                        room.is_available_for_dates
                                                            ? 'border-emerald-500/40 bg-emerald-950/80 text-emerald-300'
                                                            : 'border-rose-500/40 bg-rose-950/80 text-rose-300',
                                                    )}
                                                >
                                                    {room.is_available_for_dates ? 'Available' : 'Booked'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Details */}
                                        <div className="flex flex-1 flex-col justify-between p-5">
                                            <div>
                                                <h3 className="font-serif text-xl font-semibold text-foreground transition-colors group-hover:text-brand-burgundy dark:group-hover:text-brand-gold-text">
                                                    {room.room_type.toLowerCase() === 'suite'
                                                        ? `${titleize(room.room_type)} Suite`
                                                        : `${titleize(room.room_type)} Room`}
                                                </h3>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    Up to {room.capacity} {room.capacity === 1 ? 'Guest' : 'Guests'} · Floor {room.floor}
                                                </p>

                                                {room.description && (
                                                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                                                        {room.description}
                                                    </p>
                                                )}
                                            </div>

                                            {/* Pricing & Booking Action */}
                                            <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                                                <div>
                                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                        Per Night
                                                    </p>
                                                    <p className="mt-0.5 font-serif text-xl font-bold text-foreground">
                                                        {formatCurrency(room.price_per_night)}
                                                    </p>
                                                </div>

                                                {room.is_available_for_dates ? (
                                                    <Button
                                                        size="sm"
                                                        asChild
                                                        className="h-9 rounded-lg bg-brand-burgundy px-4 text-xs font-medium text-white hover:bg-brand-burgundy-hover"
                                                    >
                                                        <Link href={bookingHref(room.id, dates)}>Book Room</Link>
                                                    </Button>
                                                ) : (
                                                    <div className="rounded-lg border border-border bg-secondary px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                        Unavailable
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </div>
                    ) : (
                        /* Staff Inventory Table Container */
                        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                            {/* Directory Header Bar */}
                            <div className="flex flex-col gap-2 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between bg-muted/20">
                                <div className="flex items-center gap-2">
                                    <BedDouble className="size-4 text-brand-burgundy dark:text-brand-gold-text" />
                                    <h2 className="font-serif text-base font-semibold text-foreground">
                                        Room Inventory Directory
                                    </h2>
                                    <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                                        {rooms.total} {rooms.total === 1 ? 'room' : 'rooms'}
                                    </span>
                                </div>
                                {hasActiveFilters && (
                                    <span className="text-xs text-muted-foreground">
                                        Showing filtered inventory
                                    </span>
                                )}
                            </div>

                            {/* Desktop & Tablet Table */}
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-left text-xs min-w-[1080px]">
                                    <thead className="border-b border-border/80 bg-muted/40 font-semibold uppercase tracking-wider text-muted-foreground">
                                        <tr>
                                            <th scope="col" className="px-4 py-3.5">Room</th>
                                            <th scope="col" className="px-4 py-3.5">Photo</th>
                                            <th scope="col" className="px-4 py-3.5">Type</th>
                                            <th scope="col" className="px-4 py-3.5">Floor</th>
                                            <th scope="col" className="px-4 py-3.5">Capacity</th>
                                            <th scope="col" className="px-4 py-3.5 text-right">Rate / night</th>
                                            <th scope="col" className="px-4 py-3.5">Status</th>
                                            <th scope="col" className="px-4 py-3.5">Guest</th>
                                            <th scope="col" className="px-4 py-3.5">Stay</th>
                                            <th scope="col" className="px-4 py-3.5">Reservation</th>
                                            <th scope="col" className="px-4 py-3.5">State</th>
                                            {canManage && <th scope="col" className="px-4 py-3.5 text-right">Actions</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {rooms.data.map((room) => {
                                            const reservation = room.current_reservation ?? room.upcoming_reservation;
                                            const isCurrent = room.current_reservation !== null && room.current_reservation !== undefined;

                                            return (
                                                <tr key={room.id} className="transition-colors hover:bg-muted/20">
                                                    {/* Room Number */}
                                                    <td className="px-4 py-3.5">
                                                        <span className="font-serif text-lg font-bold text-foreground">
                                                            {room.room_number}
                                                        </span>
                                                    </td>

                                                    {/* Photo */}
                                                    <td className="px-4 py-3.5">
                                                        <RoomImage
                                                            src={room.image_url}
                                                            alt={`Room ${room.room_number}`}
                                                            className="size-12 rounded-lg border border-border object-cover shadow-2xs"
                                                        />
                                                    </td>

                                                    {/* Room Type */}
                                                    <td className="px-4 py-3.5 font-medium text-foreground">
                                                        {titleize(room.room_type)}
                                                    </td>

                                                    {/* Floor */}
                                                    <td className="px-4 py-3.5 font-mono text-muted-foreground">
                                                        Floor {room.floor}
                                                    </td>

                                                    {/* Capacity */}
                                                    <td className="px-4 py-3.5 text-muted-foreground">
                                                        <span className="flex items-center gap-1">
                                                            <Users className="size-3 text-muted-foreground/60 shrink-0" />
                                                            {room.capacity} {room.capacity === 1 ? 'guest' : 'guests'}
                                                        </span>
                                                    </td>

                                                    {/* Rate / night */}
                                                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-foreground">
                                                        {formatCurrency(room.price_per_night)}
                                                    </td>

                                                    {/* Operational Status */}
                                                    <td className="px-4 py-3.5">
                                                        <RoomStatusBadge status={room.status} dot />
                                                    </td>

                                                    {/* Guest Info */}
                                                    <td className="px-4 py-3.5">
                                                        {reservation?.guest ? (
                                                            <div>
                                                                <p className="font-semibold text-foreground flex items-center gap-1 truncate max-w-[170px]">
                                                                    <User className="size-3 text-muted-foreground/70 shrink-0" />
                                                                    {reservation.guest.first_name} {reservation.guest.last_name}
                                                                </p>
                                                                <p className="text-[11px] text-muted-foreground mt-0.5">
                                                                    {isCurrent ? (
                                                                        <span className="font-medium text-blue-600 dark:text-blue-400">
                                                                            Current guest
                                                                        </span>
                                                                    ) : (
                                                                        <span className="font-medium text-amber-600 dark:text-amber-400">
                                                                            Upcoming guest
                                                                        </span>
                                                                    )}
                                                                </p>
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground/80">No current booking</span>
                                                        )}
                                                    </td>

                                                    {/* Stay Dates */}
                                                    <td className="px-4 py-3.5 text-muted-foreground">
                                                        {reservation ? (
                                                            <div className="whitespace-nowrap">
                                                                <p className="font-medium text-foreground">
                                                                    {formatDate(reservation.check_in_date)}{' '}
                                                                    <span className="text-muted-foreground">→</span>{' '}
                                                                    {formatDate(reservation.check_out_date)}
                                                                </p>
                                                                <p className="text-[11px] text-muted-foreground mt-0.5 capitalize">
                                                                    {reservation.number_of_nights ? `${reservation.number_of_nights} nts · ` : ''}
                                                                    {titleize(reservation.status)}
                                                                </p>
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground">—</span>
                                                        )}
                                                    </td>

                                                    {/* Reservation Confirmation Link */}
                                                    <td className="px-4 py-3.5">
                                                        {reservation ? (
                                                            <Link
                                                                href={ReservationController.show(reservation)}
                                                                className="font-mono text-xs font-medium text-brand-burgundy dark:text-rose-400 hover:underline"
                                                                title={`View reservation ${reservation.reservation_number}`}
                                                            >
                                                                {reservation.reservation_number}
                                                            </Link>
                                                        ) : (
                                                            <span className="text-muted-foreground">—</span>
                                                        )}
                                                    </td>

                                                    {/* Active / Inactive State */}
                                                    <td className="px-4 py-3.5">
                                                        {room.is_active ? (
                                                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                                                Active
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                                                <span className="size-1.5 rounded-full bg-muted-foreground" />
                                                                Inactive
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Row Actions */}
                                                    {canManage && (
                                                        <td className="px-4 py-3.5 text-right">
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                asChild
                                                                className="h-8 px-2 text-xs font-medium text-muted-foreground hover:text-brand-burgundy hover:bg-brand-burgundy/10 gap-1"
                                                                title={`Edit room ${room.room_number}`}
                                                            >
                                                                <Link href={edit(room)}>
                                                                    <Edit3 className="size-3.5" />
                                                                    <span>Edit</span>
                                                                </Link>
                                                            </Button>
                                                        </td>
                                                    )}
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile View: Cards */}
                            <div className="grid gap-3 p-4 md:hidden">
                                {rooms.data.map((room) => {
                                    const reservation = room.current_reservation ?? room.upcoming_reservation;
                                    const isCurrent = room.current_reservation !== null && room.current_reservation !== undefined;

                                    return (
                                        <article
                                            key={room.id}
                                            className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-3"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <RoomImage
                                                        src={room.image_url}
                                                        alt={`Room ${room.room_number}`}
                                                        className="size-12 rounded-lg border border-border object-cover"
                                                    />
                                                    <div>
                                                        <span className="font-serif text-lg font-bold text-foreground">
                                                            Room {room.room_number}
                                                        </span>
                                                        <p className="text-xs text-muted-foreground">
                                                            {titleize(room.room_type)} · Floor {room.floor}
                                                        </p>
                                                    </div>
                                                </div>

                                                <RoomStatusBadge status={room.status} dot />
                                            </div>

                                            <div className="grid grid-cols-2 gap-2 text-xs border-t border-border/80 pt-2 text-muted-foreground">
                                                <div>
                                                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                                                        Rate / Night
                                                    </span>
                                                    <span className="font-mono font-bold text-foreground text-sm">
                                                        {formatCurrency(room.price_per_night)}
                                                    </span>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                                                        Capacity
                                                    </span>
                                                    <span className="font-medium text-foreground">
                                                        {room.capacity} {room.capacity === 1 ? 'Guest' : 'Guests'}
                                                    </span>
                                                </div>
                                            </div>

                                            {reservation?.guest ? (
                                                <div className="rounded-lg bg-muted/30 p-2.5 text-xs space-y-1 border border-border/60">
                                                    <div className="flex items-center justify-between font-medium">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {reservation.guest.first_name} {reservation.guest.last_name}
                                                        </span>
                                                        <span className="text-[10px] text-muted-foreground">
                                                            {isCurrent ? 'Current' : 'Upcoming'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                                        <span>
                                                            {formatDate(reservation.check_in_date)} → {formatDate(reservation.check_out_date)}
                                                        </span>
                                                        <Link
                                                            href={ReservationController.show(reservation)}
                                                            className="font-mono text-brand-burgundy dark:text-rose-400 hover:underline"
                                                        >
                                                            {reservation.reservation_number}
                                                        </Link>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="text-xs text-muted-foreground italic">
                                                    No current booking
                                                </div>
                                            )}

                                            {canManage && (
                                                <div className="flex items-center justify-end border-t border-border/80 pt-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                        className="h-8 gap-1 text-xs"
                                                    >
                                                        <Link href={edit(room)}>
                                                            <Edit3 className="size-3.5" />
                                                            Edit Room
                                                        </Link>
                                                    </Button>
                                                </div>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>

                            {/* Integrated Pagination Footer */}
                            {rooms.total > 0 && (
                                <div className="flex flex-col gap-3 border-t border-border/80 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between bg-muted/20">
                                    <div className="text-xs text-muted-foreground">
                                        {rooms.from && rooms.to ? (
                                            <span>
                                                Showing{' '}
                                                <strong className="font-semibold text-foreground">{rooms.from}</strong> to{' '}
                                                <strong className="font-semibold text-foreground">{rooms.to}</strong> of{' '}
                                                <strong className="font-semibold text-foreground">{rooms.total}</strong> rooms
                                            </span>
                                        ) : (
                                            <span>Total: {rooms.total} rooms</span>
                                        )}
                                    </div>

                                    {rooms.last_page > 1 && (() => {
                                        const prevUrl = rooms.links[0]?.url;
                                        const nextUrl = rooms.links[rooms.links.length - 1]?.url;

                                        return (
                                            <div className="flex items-center gap-1.5 self-center sm:self-auto">
                                                {/* Prev Button */}
                                                {prevUrl ? (
                                                    <Button variant="outline" size="sm" asChild className="h-8 gap-1 px-2.5 text-xs">
                                                        <Link
                                                            href={prevUrl}
                                                            preserveScroll
                                                            preserveState
                                                            aria-label="Previous page"
                                                        >
                                                            <ChevronLeft className="size-3.5" />
                                                            <span className="hidden sm:inline">Previous</span>
                                                        </Link>
                                                    </Button>
                                                ) : (
                                                    <Button variant="outline" size="sm" disabled className="h-8 gap-1 px-2.5 text-xs opacity-50">
                                                        <ChevronLeft className="size-3.5" />
                                                        <span className="hidden sm:inline">Previous</span>
                                                    </Button>
                                                )}

                                                {/* Numbered Page Links */}
                                                <div className="hidden sm:flex items-center gap-1">
                                                    {rooms.links.slice(1, -1).map((link, idx) => {
                                                        if (link.label === '...') {
                                                            return (
                                                                <span key={`dots-${idx}`} className="px-2 text-xs text-muted-foreground">
                                                                    &hellip;
                                                                </span>
                                                            );
                                                        }

                                                        return link.url ? (
                                                            <Button
                                                                key={`page-${link.label}`}
                                                                variant={link.active ? 'default' : 'outline'}
                                                                size="sm"
                                                                asChild
                                                                className={cn(
                                                                    'h-8 w-8 p-0 text-xs',
                                                                    link.active &&
                                                                        'bg-brand-burgundy text-white hover:bg-brand-burgundy/90 pointer-events-none',
                                                                )}
                                                            >
                                                                <Link href={link.url} preserveScroll preserveState>
                                                                    {link.label}
                                                                </Link>
                                                            </Button>
                                                        ) : (
                                                            <span
                                                                key={`page-${idx}`}
                                                                className="inline-flex h-8 w-8 items-center justify-center text-xs text-muted-foreground"
                                                            >
                                                                {link.label}
                                                            </span>
                                                        );
                                                    })}
                                                </div>

                                                {/* Next Button */}
                                                {nextUrl ? (
                                                    <Button variant="outline" size="sm" asChild className="h-8 gap-1 px-2.5 text-xs">
                                                        <Link
                                                            href={nextUrl}
                                                            preserveScroll
                                                            preserveState
                                                            aria-label="Next page"
                                                        >
                                                            <span className="hidden sm:inline">Next</span>
                                                            <ChevronRight className="size-3.5" />
                                                        </Link>
                                                    </Button>
                                                ) : (
                                                    <Button variant="outline" size="sm" disabled className="h-8 gap-1 px-2.5 text-xs opacity-50">
                                                        <span className="hidden sm:inline">Next</span>
                                                        <ChevronRight className="size-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </PageShell>
        </>
    );
}

Rooms.layout = {
    breadcrumbs: [{ title: 'Rooms', href: RoomController.index() }],
};
