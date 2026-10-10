import { Form, Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    BedDouble,
    Calendar,
    CalendarCheck,
    Check,
    CheckCircle,
    ChevronLeft,
    ChevronRight,
    Clock,
    Eye,
    FileText,
    Loader2,
    LogIn,
    LogOut,
    MoreHorizontal,
    Pencil,
    Plus,
    Receipt,
    RotateCcw,
    Search,
    User as UserIcon,
    X,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import ReservationController, {
    approve,
    cancel,
    create,
    edit,
    folio,
    index,
    registrationCard,
    show,
} from '@/actions/App/Http/Controllers/ReservationController';
import { CheckInModal } from '@/components/check-in-out/check-in-modal';
import { CheckOutModal } from '@/components/check-in-out/check-out-modal';
import Heading from '@/components/heading';
import { NativeSelect } from '@/components/native-select';
import { PageShell } from '@/components/page-shell';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import RoomImage from '@/components/room-image';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { formatCurrency, titleize } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Reservation, ReservationFilters, ReservationStatus } from '@/types';

type Summary = {
    today_arrivals: number;
    today_departures: number;
    confirmed_count: number;
    checked_in_count: number;
    pending_count?: number;
};

type Props = {
    reservations: PaginatedReservations;
    filters: ReservationFilters;
    statuses: ReservationStatus[];
    canManage: boolean;
    summary: Summary;
};

type PaginatedReservations = {
    data: Reservation[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    total: number;
    from?: number | null;
    to?: number | null;
    per_page?: number;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function ReservationsIndex({
    reservations,
    filters,
    statuses,
    canManage,
    summary,
}: Props) {
    const [isSearching, setIsSearching] = useState(false);
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [checkInDate, setCheckInDate] = useState(filters.check_in_date ?? '');
    const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null);
    const [checkInTarget, setCheckInTarget] = useState<Reservation | null>(null);
    const [checkOutTarget, setCheckOutTarget] = useState<Reservation | null>(null);
    const [approvingId, setApprovingId] = useState<number | null>(null);

    const todayDate = new Date().toISOString().slice(0, 10);

    function handleApprove(resId: number) {
        setApprovingId(resId);
        router.patch(
            approve.url(resId),
            {},
            {
                preserveScroll: true,
                onFinish: () => setApprovingId(null),
            },
        );
    }

    function applyFilters(newSearch = search, newStatus = status, newCheckIn = checkInDate) {
        setIsSearching(true);

        const query: Record<string, string> = {};
        if (newSearch.trim()) query.search = newSearch.trim();
        if (newStatus) query.status = newStatus;
        if (newCheckIn) query.check_in_date = newCheckIn;

        router.get(
            index.url({ query }),
            {},
            {
                preserveState: true,
                replace: true,
                onFinish: () => setIsSearching(false),
            },
        );
    }

    function clearFilters() {
        setSearch('');
        setStatus('');
        setCheckInDate('');
        setIsSearching(true);
        router.get(
            index.url(),
            {},
            {
                preserveState: true,
                replace: true,
                onFinish: () => setIsSearching(false),
            },
        );
    }

    // Interactive Metric Toggles
    function toggleSummaryFilter(targetStatus: string, targetDate = '') {
        const isCurrentActive =
            status === targetStatus && (targetDate ? checkInDate === targetDate : !checkInDate);

        if (isCurrentActive) {
            // Clear back to neutral
            setStatus('');
            setCheckInDate('');
            applyFilters(search, '', '');
        } else {
            setStatus(targetStatus);
            setCheckInDate(targetDate);
            applyFilters(search, targetStatus, targetDate);
        }
    }

    const hasActiveFilters = Boolean(search || status || checkInDate);

    // Summary Metric Active Checks
    const isPendingActive = status === 'pending' && !checkInDate;
    const isArrivalsActive = status === 'confirmed' && checkInDate === todayDate;
    const isDeparturesActive = status === 'checked_in' && !checkInDate;
    const isConfirmedActive = status === 'confirmed' && !checkInDate;
    const isCheckedInActive = status === 'checked_in' && !checkInDate;

    // Pagination helper URLs
    const prevUrl = reservations.links[0]?.url;
    const nextUrl = reservations.links[reservations.links.length - 1]?.url;

    return (
        <>
            <Head title="Reservations Workspace" />

            <PageShell width="wide" className="space-y-6">
                {/* 1. Page Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/5 pb-4">
                    <Heading
                        eyebrow="Operations"
                        title="Reservations Workspace"
                        description="Complete stay ledger, guest bookings, status tracking, and folio balances."
                    />
                    {canManage && (
                        <div className="flex items-center gap-2">
                            <Button
                                asChild
                                size="sm"
                                className="gap-2 bg-brand-burgundy text-white hover:bg-brand-burgundy-hover shadow-2xs h-9 px-4 font-medium"
                            >
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    New Reservation
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>

                {/* 2. Interactive Operational Summary Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {/* Pending Approval */}
                    <button
                        type="button"
                        onClick={() => toggleSummaryFilter('pending', '')}
                        className={cn(
                            'group flex flex-col justify-between rounded-xl border p-4 text-left transition-all shadow-2xs',
                            isPendingActive
                                ? 'border-amber-500/80 bg-amber-500/10 ring-1 ring-amber-500/50'
                                : 'border-border/80 bg-card hover:border-amber-500/40 hover:bg-card/80',
                        )}
                        title="Click to filter by pending approval"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Pending Approval
                            </span>
                            <Clock
                                className={cn(
                                    'size-4 transition-colors',
                                    isPendingActive ? 'text-amber-500' : 'text-muted-foreground/60 group-hover:text-amber-500',
                                )}
                            />
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="font-serif text-2xl font-bold tracking-tight text-foreground">
                                {summary.pending_count ?? 0}
                            </span>
                            <span className="text-[11px] text-muted-foreground">Awaiting review</span>
                        </div>
                    </button>

                    {/* Today's Arrivals */}
                    <button
                        type="button"
                        onClick={() => toggleSummaryFilter('confirmed', todayDate)}
                        className={cn(
                            'group flex flex-col justify-between rounded-xl border p-4 text-left transition-all shadow-2xs',
                            isArrivalsActive
                                ? 'border-emerald-500/80 bg-emerald-500/10 ring-1 ring-emerald-500/50'
                                : 'border-border/80 bg-card hover:border-emerald-500/40 hover:bg-card/80',
                        )}
                        title="Click to filter by today's arrivals"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Today's Arrivals
                            </span>
                            <LogIn
                                className={cn(
                                    'size-4 transition-colors',
                                    isArrivalsActive ? 'text-emerald-500' : 'text-muted-foreground/60 group-hover:text-emerald-500',
                                )}
                            />
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="font-serif text-2xl font-bold tracking-tight text-foreground">
                                {summary.today_arrivals}
                            </span>
                            <span className="text-[11px] text-muted-foreground">Expected arrivals</span>
                        </div>
                    </button>

                    {/* Today's Departures */}
                    <button
                        type="button"
                        onClick={() => toggleSummaryFilter('checked_in', '')}
                        className={cn(
                            'group flex flex-col justify-between rounded-xl border p-4 text-left transition-all shadow-2xs',
                            isDeparturesActive
                                ? 'border-rose-500/80 bg-rose-500/10 ring-1 ring-rose-500/50'
                                : 'border-border/80 bg-card hover:border-rose-500/40 hover:bg-card/80',
                        )}
                        title="Click to filter by active stays"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Today's Departures
                            </span>
                            <LogOut
                                className={cn(
                                    'size-4 transition-colors',
                                    isDeparturesActive ? 'text-rose-500' : 'text-muted-foreground/60 group-hover:text-rose-500',
                                )}
                            />
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="font-serif text-2xl font-bold tracking-tight text-foreground">
                                {summary.today_departures}
                            </span>
                            <span className="text-[11px] text-muted-foreground">Due checkout</span>
                        </div>
                    </button>

                    {/* Confirmed Stays */}
                    <button
                        type="button"
                        onClick={() => toggleSummaryFilter('confirmed', '')}
                        className={cn(
                            'group flex flex-col justify-between rounded-xl border p-4 text-left transition-all shadow-2xs',
                            isConfirmedActive
                                ? 'border-sky-500/80 bg-sky-500/10 ring-1 ring-sky-500/50'
                                : 'border-border/80 bg-card hover:border-sky-500/40 hover:bg-card/80',
                        )}
                        title="Click to filter by confirmed stays"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Confirmed Stays
                            </span>
                            <CalendarCheck
                                className={cn(
                                    'size-4 transition-colors',
                                    isConfirmedActive ? 'text-sky-500' : 'text-muted-foreground/60 group-hover:text-sky-500',
                                )}
                            />
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="font-serif text-2xl font-bold tracking-tight text-foreground">
                                {summary.confirmed_count}
                            </span>
                            <span className="text-[11px] text-muted-foreground">Upcoming bookings</span>
                        </div>
                    </button>

                    {/* Checked In */}
                    <button
                        type="button"
                        onClick={() => toggleSummaryFilter('checked_in', '')}
                        className={cn(
                            'group flex flex-col justify-between rounded-xl border p-4 text-left transition-all shadow-2xs col-span-2 sm:col-span-1',
                            isCheckedInActive
                                ? 'border-brand-gold/80 bg-brand-gold/10 ring-1 ring-brand-gold/50'
                                : 'border-border/80 bg-card hover:border-brand-gold/40 hover:bg-card/80',
                        )}
                        title="Click to filter by checked-in guests"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Checked In
                            </span>
                            <BedDouble
                                className={cn(
                                    'size-4 transition-colors',
                                    isCheckedInActive ? 'text-brand-gold' : 'text-muted-foreground/60 group-hover:text-brand-gold',
                                )}
                            />
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="font-serif text-2xl font-bold tracking-tight text-foreground">
                                {summary.checked_in_count}
                            </span>
                            <span className="text-[11px] text-muted-foreground">In-house guests</span>
                        </div>
                    </button>
                </div>

                {/* 3. Search & Operational Filter Bar */}
                <div className="rounded-xl border border-border/80 bg-card p-3 sm:p-4 shadow-2xs">
                    <form
                        className="flex flex-col gap-3 lg:flex-row lg:items-center"
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters();
                        }}
                    >
                        {/* Search Input */}
                        <div className="relative min-w-0 flex-1">
                            <Search className="text-muted-foreground absolute top-3 left-3 size-4" />
                            <Input
                                name="search"
                                className="pl-9 pr-8 h-10 text-xs bg-background/50 border-border"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by confirmation #, guest name, or email…"
                                aria-label="Search reservations"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        applyFilters('', status, checkInDate);
                                    }}
                                    className="absolute right-2.5 top-3 text-muted-foreground hover:text-foreground"
                                    aria-label="Clear search text"
                                >
                                    <X className="size-4" />
                                </button>
                            )}
                        </div>

                        {/* Status Filter */}
                        <div className="flex flex-wrap items-center gap-2">
                            <NativeSelect
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilters(search, e.target.value, checkInDate);
                                }}
                                className="h-10 min-w-36 text-xs bg-background/50 border-border"
                                aria-label="Filter by reservation status"
                            >
                                <option value="">All Statuses</option>
                                {statuses.map((s) => (
                                    <option key={s} value={s}>
                                        {titleize(s)}
                                    </option>
                                ))}
                            </NativeSelect>

                            {/* Arrival Date Filter */}
                            <div className="flex items-center gap-1.5 h-10 px-3 rounded-md border border-border bg-background/50">
                                <Calendar className="size-3.5 text-muted-foreground shrink-0" />
                                <span className="text-[11px] text-muted-foreground font-medium shrink-0">Arrival:</span>
                                <Input
                                    type="date"
                                    value={checkInDate}
                                    onChange={(e) => {
                                        setCheckInDate(e.target.value);
                                        applyFilters(search, status, e.target.value);
                                    }}
                                    className="h-7 border-0 bg-transparent p-0 text-xs focus-visible:ring-0 shadow-none w-28 sm:w-32"
                                    aria-label="Filter by arrival date"
                                />
                                {checkInDate && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setCheckInDate('');
                                            applyFilters(search, status, '');
                                        }}
                                        className="text-muted-foreground hover:text-foreground ml-1"
                                        aria-label="Clear arrival date"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Submit Filter Button */}
                            <Button
                                type="submit"
                                variant="secondary"
                                size="sm"
                                className="h-10 px-4 text-xs font-medium"
                                disabled={isSearching}
                            >
                                {isSearching ? (
                                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                ) : (
                                    <Search className="mr-1.5 size-3.5 text-muted-foreground" />
                                )}
                                Filter
                            </Button>

                            {/* Reset All Filters */}
                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={clearFilters}
                                    className="h-10 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1.5"
                                    title="Reset all active filters"
                                >
                                    <RotateCcw className="size-3.5" />
                                    Reset
                                </Button>
                            )}
                        </div>
                    </form>
                </div>

                {/* 4. Reservations Workspace Table & Mobile Cards */}
                <div className={cn('transition-opacity duration-150', isSearching && 'opacity-60 pointer-events-none')}>
                    {reservations.data.length === 0 ? (
                        <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-border/80 bg-card p-12 text-center shadow-2xs">
                            <div className="size-12 rounded-full bg-brand-burgundy/10 flex items-center justify-center text-brand-burgundy mb-3">
                                <AlertCircle className="size-6" />
                            </div>
                            <p className="font-serif text-xl font-semibold text-foreground">No reservations found</p>
                            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                                {hasActiveFilters
                                    ? 'No bookings match your selected criteria. Try adjusting or clearing active filters.'
                                    : 'There are currently no recorded reservations in the system.'}
                            </p>
                            {hasActiveFilters && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={clearFilters}
                                    className="mt-4 gap-1.5 text-xs"
                                >
                                    <RotateCcw className="size-3.5" />
                                    Clear All Filters
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-2xs">
                            {/* Desktop Data-Dense Table */}
                            <div className="hidden overflow-x-auto md:block">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-border/80 bg-muted/40 font-medium text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-3.5 font-semibold text-[11px] uppercase tracking-wider">
                                                Reservation
                                            </th>
                                            <th className="px-4 py-3.5 font-semibold text-[11px] uppercase tracking-wider">
                                                Guest Details
                                            </th>
                                            <th className="px-4 py-3.5 font-semibold text-[11px] uppercase tracking-wider">
                                                Assigned Room
                                            </th>
                                            <th className="px-4 py-3.5 font-semibold text-[11px] uppercase tracking-wider">
                                                Stay Dates &amp; Duration
                                            </th>
                                            <th className="px-4 py-3.5 font-semibold text-[11px] uppercase tracking-wider">
                                                Status
                                            </th>
                                            <th className="px-4 py-3.5 text-right font-semibold text-[11px] uppercase tracking-wider">
                                                Total
                                            </th>
                                            <th className="px-4 py-3.5 text-right font-semibold text-[11px] uppercase tracking-wider">
                                                Paid
                                            </th>
                                            <th className="px-4 py-3.5 text-right font-semibold text-[11px] uppercase tracking-wider">
                                                Balance
                                            </th>
                                            <th className="px-4 py-3.5 text-right font-semibold text-[11px] uppercase tracking-wider">
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {reservations.data.map((res) => {
                                            const totalAmount = Number(res.total_amount ?? 0);
                                            const totalPaid = Number(res.total_paid ?? 0);
                                            const remaining = Number(res.remaining_balance ?? Math.max(0, totalAmount - totalPaid));
                                            const isPaid = remaining <= 0;
                                            const guestFullName = res.guest
                                                ? `${res.guest.first_name} ${res.guest.last_name}`
                                                : 'Guest';
                                            const roomLabel = res.room ? `Room ${res.room.room_number}` : 'unassigned room';

                                            return (
                                                <tr
                                                    key={res.id}
                                                    className="hover:bg-muted/30 transition-colors group"
                                                >
                                                    {/* Confirmation Number */}
                                                    <td className="px-4 py-3.5 align-middle">
                                                        <div className="flex flex-col">
                                                            <Link
                                                                href={show(res)}
                                                                className="font-mono text-xs font-semibold text-brand-gold-soft hover:underline tracking-tight"
                                                            >
                                                                {res.reservation_number}
                                                            </Link>
                                                            <span className="text-[10px] text-muted-foreground mt-0.5">
                                                                Booked {formatDate(res.created_at)}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    {/* Guest Details */}
                                                    <td className="px-4 py-3.5 align-middle">
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="size-7 rounded-full bg-brand-burgundy/15 text-brand-burgundy dark:text-rose-300 font-serif font-bold text-xs flex items-center justify-center shrink-0 border border-brand-burgundy/25">
                                                                {res.guest?.first_name?.charAt(0) ?? 'G'}
                                                            </div>
                                                            <div className="min-w-0 max-w-[200px]">
                                                                <div className="font-semibold text-foreground truncate">
                                                                    {guestFullName}
                                                                </div>
                                                                <div className="text-[11px] text-muted-foreground truncate">
                                                                    {res.guest?.email || res.guest?.phone || '—'}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Assigned Room */}
                                                    <td className="px-4 py-3.5 align-middle">
                                                        {res.room ? (
                                                            <div className="flex items-center gap-2.5">
                                                                <RoomImage
                                                                    src={res.room.image_url}
                                                                    alt={`Room ${res.room.room_number}`}
                                                                    className="aspect-[4/3] w-10 shrink-0 rounded-md border border-border/80 object-cover shadow-2xs"
                                                                />
                                                                <div>
                                                                    <div className="font-serif font-bold text-foreground">
                                                                        Room {res.room.room_number}
                                                                    </div>
                                                                    <div className="text-muted-foreground text-[10px] capitalize">
                                                                        {titleize(res.room.room_type)}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-dashed text-muted-foreground text-[10px] font-normal"
                                                            >
                                                                Unassigned
                                                            </Badge>
                                                        )}
                                                    </td>

                                                    {/* Stay Dates & Duration */}
                                                    <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                                                        <div className="font-medium text-foreground">
                                                            {formatDate(res.check_in_date)} → {formatDate(res.check_out_date)}
                                                        </div>
                                                        <div className="text-[11px] text-muted-foreground mt-0.5">
                                                            {res.number_of_nights} night{res.number_of_nights === 1 ? '' : 's'} · {res.adults} adult{res.adults === 1 ? '' : 's'}
                                                            {res.children > 0 && `, ${res.children} child${res.children === 1 ? '' : 'ren'}`}
                                                        </div>
                                                    </td>

                                                    {/* Reservation Status & Payment Pill */}
                                                    <td className="px-4 py-3.5 align-middle">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <ReservationStatusBadge status={res.status} dot={true} />

                                                            {/* Payment Status Pill */}
                                                            {res.payment_status === 'paid' && (
                                                                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                                                                    <Check className="size-2.5" />
                                                                    Paid in Full
                                                                </span>
                                                            )}
                                                            {res.payment_status === 'pending_verification' && (
                                                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300 border border-amber-500/25">
                                                                    <Clock className="size-2.5" />
                                                                    Proof Pending
                                                                </span>
                                                            )}
                                                            {res.payment_status === 'partially_paid' && (
                                                                <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:text-blue-400 border border-blue-500/20">
                                                                    Partial Paid
                                                                </span>
                                                            )}
                                                            {res.payment_status === 'unpaid' && (
                                                                <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground border border-border/80">
                                                                    Unpaid
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Total Amount */}
                                                    <td className="px-4 py-3.5 text-right align-middle font-mono font-medium tabular-nums text-foreground">
                                                        {formatCurrency(totalAmount)}
                                                    </td>

                                                    {/* Total Paid */}
                                                    <td className="px-4 py-3.5 text-right align-middle font-mono font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                                                        {formatCurrency(totalPaid)}
                                                    </td>

                                                    {/* Outstanding Balance */}
                                                    <td className="px-4 py-3.5 text-right align-middle">
                                                        {isPaid ? (
                                                            <div className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                                                <Check className="size-3" />
                                                                ₱0.00
                                                            </div>
                                                        ) : (
                                                            <div className="flex flex-col items-end">
                                                                <span className="font-serif font-bold text-xs tabular-nums text-brand-burgundy dark:text-[#E2829D]">
                                                                    {formatCurrency(remaining)}
                                                                </span>
                                                                <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                                                    Due
                                                                </span>
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Row Actions */}
                                                    <td className="px-4 py-3.5 text-right align-middle whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            {/* Primary Contextual Action Button */}
                                                            {canManage && res.status === 'pending' && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    disabled={approvingId === res.id}
                                                                    onClick={() => handleApprove(res.id)}
                                                                    className="h-8 text-xs px-2.5 bg-brand-burgundy text-white hover:bg-brand-burgundy-hover shadow-2xs font-medium gap-1"
                                                                    aria-label={`Approve booking ${res.reservation_number}`}
                                                                >
                                                                    {approvingId === res.id ? (
                                                                        <Loader2 className="size-3 animate-spin text-[#C8A96B]" />
                                                                    ) : (
                                                                        <CheckCircle className="size-3 text-[#C8A96B]" />
                                                                    )}
                                                                    {approvingId === res.id ? 'Approving…' : 'Approve'}
                                                                </Button>
                                                            )}

                                                            {canManage && res.status === 'confirmed' && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    className="h-8 text-xs px-2.5 bg-emerald-700 text-white hover:bg-emerald-800 shadow-2xs font-medium gap-1"
                                                                    onClick={() => setCheckInTarget(res)}
                                                                    aria-label={`Check in ${guestFullName}, ${roomLabel}`}
                                                                >
                                                                    <LogIn className="size-3" />
                                                                    Check In
                                                                </Button>
                                                            )}

                                                            {canManage && res.status === 'checked_in' && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    className="h-8 text-xs px-2.5 bg-amber-600 text-white hover:bg-amber-700 shadow-2xs font-medium gap-1"
                                                                    onClick={() => setCheckOutTarget(res)}
                                                                    aria-label={`Check out ${guestFullName}, ${roomLabel}`}
                                                                >
                                                                    <LogOut className="size-3" />
                                                                    Check Out
                                                                </Button>
                                                            )}

                                                            {/* Quick View Button */}
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-8 text-xs px-2.5 gap-1 hover:bg-muted/50"
                                                                asChild
                                                            >
                                                                <Link href={show(res)}>
                                                                    <Eye className="size-3.5 text-muted-foreground" />
                                                                    View
                                                                </Link>
                                                            </Button>

                                                            {/* Overflow Actions Menu */}
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                                                        aria-label="More actions"
                                                                    >
                                                                        <MoreHorizontal className="size-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end" className="w-48">
                                                                    <DropdownMenuItem asChild>
                                                                        <Link href={show(res)} className="gap-2 text-xs">
                                                                            <Eye className="size-3.5" />
                                                                            View Details
                                                                        </Link>
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem asChild>
                                                                        <Link href={folio(res)} className="gap-2 text-xs">
                                                                            <Receipt className="size-3.5" />
                                                                            Folio &amp; Invoice
                                                                        </Link>
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem asChild>
                                                                        <Link href={registrationCard(res)} className="gap-2 text-xs">
                                                                            <FileText className="size-3.5" />
                                                                            Registration Card
                                                                        </Link>
                                                                    </DropdownMenuItem>

                                                                    {canManage &&
                                                                        !['cancelled', 'checked_in', 'checked_out'].includes(res.status) && (
                                                                            <DropdownMenuItem asChild>
                                                                                <Link href={edit(res)} className="gap-2 text-xs">
                                                                                    <Pencil className="size-3.5" />
                                                                                    Edit Reservation
                                                                                </Link>
                                                                            </DropdownMenuItem>
                                                                        )}

                                                                    {canManage && ['pending', 'confirmed'].includes(res.status) && (
                                                                        <>
                                                                            <DropdownMenuSeparator />
                                                                            <DropdownMenuItem
                                                                                onClick={() => setCancelTarget(res)}
                                                                                className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10"
                                                                            >
                                                                                <XCircle className="size-3.5" />
                                                                                Cancel Reservation
                                                                            </DropdownMenuItem>
                                                                        </>
                                                                    )}
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Responsive Mobile Cards View (< 768px) */}
                            <div className="grid gap-3 p-3 md:hidden">
                                {reservations.data.map((res) => {
                                    const totalAmount = Number(res.total_amount ?? 0);
                                    const totalPaid = Number(res.total_paid ?? 0);
                                    const remaining = Number(res.remaining_balance ?? Math.max(0, totalAmount - totalPaid));
                                    const isPaid = remaining <= 0;
                                    const guestFullName = res.guest
                                        ? `${res.guest.first_name} ${res.guest.last_name}`
                                        : 'Guest';
                                    const roomLabel = res.room ? `Room ${res.room.room_number}` : 'unassigned room';

                                    return (
                                        <article
                                            key={res.id}
                                            className="rounded-xl border border-border/80 bg-background/50 p-4 shadow-2xs space-y-3"
                                        >
                                            <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-3">
                                                <div>
                                                    <Link
                                                        href={show(res)}
                                                        className="font-mono text-xs font-semibold text-brand-gold-soft hover:underline"
                                                    >
                                                        {res.reservation_number}
                                                    </Link>
                                                    <p className="mt-0.5 font-medium text-foreground text-sm">
                                                        {guestFullName}
                                                    </p>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        {res.guest?.email || res.guest?.phone || 'No contact'}
                                                    </p>
                                                </div>
                                                <ReservationStatusBadge status={res.status} dot={true} />
                                            </div>

                                            <div className="grid grid-cols-2 gap-2 text-xs">
                                                <div>
                                                    <p className="text-[10px] text-muted-foreground uppercase font-semibold">
                                                        Assigned Room
                                                    </p>
                                                    <p className="font-medium text-foreground mt-0.5">
                                                        {res.room ? (
                                                            `Room ${res.room.room_number} (${titleize(res.room.room_type)})`
                                                        ) : (
                                                            'Unassigned'
                                                        )}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-muted-foreground uppercase font-semibold">
                                                        Stay Period
                                                    </p>
                                                    <p className="font-medium text-foreground mt-0.5">
                                                        {formatDate(res.check_in_date)} ({res.number_of_nights}n)
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                                                <span className="text-muted-foreground">Folio Balance:</span>
                                                {isPaid ? (
                                                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                                        Paid in Full
                                                    </span>
                                                ) : (
                                                    <span className="font-serif font-bold text-brand-burgundy dark:text-[#E2829D]">
                                                        {formatCurrency(remaining)} due
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/60">
                                                {/* Primary action if available */}
                                                {canManage && res.status === 'pending' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        disabled={approvingId === res.id}
                                                        onClick={() => handleApprove(res.id)}
                                                        className="h-8 text-xs bg-brand-burgundy text-white hover:bg-brand-burgundy-hover"
                                                    >
                                                        {approvingId === res.id ? 'Approving…' : 'Approve'}
                                                    </Button>
                                                )}
                                                {canManage && res.status === 'confirmed' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        className="h-8 text-xs bg-emerald-700 text-white hover:bg-emerald-800"
                                                        onClick={() => setCheckInTarget(res)}
                                                    >
                                                        Check In
                                                    </Button>
                                                )}
                                                {canManage && res.status === 'checked_in' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        className="h-8 text-xs bg-amber-600 text-white hover:bg-amber-700"
                                                        onClick={() => setCheckOutTarget(res)}
                                                    >
                                                        Check Out
                                                    </Button>
                                                )}

                                                <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                                                    <Link href={show(res)}>View</Link>
                                                </Button>

                                                <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                                                    <Link href={folio(res)}>Folio</Link>
                                                </Button>

                                                {canManage && ['pending', 'confirmed'].includes(res.status) && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-8 text-xs text-destructive hover:bg-destructive/10 ml-auto"
                                                        onClick={() => setCancelTarget(res)}
                                                    >
                                                        Cancel
                                                    </Button>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {/* Integrated Pagination Bar */}
                            {reservations.total > 0 && (
                                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/80 bg-muted/20 text-xs text-muted-foreground">
                                    <div>
                                        Showing <span className="font-semibold text-foreground">{reservations.from ?? 1}</span> to{' '}
                                        <span className="font-semibold text-foreground">{reservations.to ?? reservations.data.length}</span> of{' '}
                                        <span className="font-semibold text-foreground">{reservations.total}</span> reservations
                                    </div>

                                    {reservations.last_page > 1 && (
                                        <div className="flex items-center gap-1.5">
                                            {/* Previous button */}
                                            {prevUrl ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 px-2.5 text-xs gap-1"
                                                    asChild
                                                >
                                                    <Link href={prevUrl} aria-label="Previous page">
                                                        <ChevronLeft className="size-3.5" />
                                                        <span>Prev</span>
                                                    </Link>
                                                </Button>
                                            ) : (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 px-2.5 text-xs gap-1 opacity-50 cursor-not-allowed"
                                                    disabled
                                                >
                                                    <ChevronLeft className="size-3.5" />
                                                    <span>Prev</span>
                                                </Button>
                                            )}

                                            {/* Numbered Page Buttons */}
                                            <div className="hidden sm:flex items-center gap-1">
                                                {reservations.links.slice(1, -1).map((link, idx) => {
                                                    const isEllipsis = link.label.includes('...');
                                                    if (isEllipsis) {
                                                        return (
                                                            <span key={`ellipsis-${idx}`} className="px-2 text-muted-foreground">
                                                                …
                                                            </span>
                                                        );
                                                    }

                                                    if (link.active) {
                                                        return (
                                                            <span
                                                                key={link.label}
                                                                className="flex size-8 items-center justify-center rounded-md bg-brand-burgundy text-white font-medium shadow-2xs"
                                                            >
                                                                {link.label}
                                                            </span>
                                                        );
                                                    }

                                                    return link.url ? (
                                                        <Button
                                                            key={link.label}
                                                            variant="ghost"
                                                            size="sm"
                                                            className="size-8 p-0 text-xs hover:bg-muted"
                                                            asChild
                                                        >
                                                            <Link href={link.url}>{link.label}</Link>
                                                        </Button>
                                                    ) : (
                                                        <span key={link.label} className="size-8 flex items-center justify-center text-xs opacity-50">
                                                            {link.label}
                                                        </span>
                                                    );
                                                })}
                                            </div>

                                            {/* Next button */}
                                            {nextUrl ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 px-2.5 text-xs gap-1"
                                                    asChild
                                                >
                                                    <Link href={nextUrl} aria-label="Next page">
                                                        <span>Next</span>
                                                        <ChevronRight className="size-3.5" />
                                                    </Link>
                                                </Button>
                                            ) : (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 px-2.5 text-xs gap-1 opacity-50 cursor-not-allowed"
                                                    disabled
                                                >
                                                    <span>Next</span>
                                                    <ChevronRight className="size-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </PageShell>

            {/* Shared Reception Check-In Modal */}
            <CheckInModal
                reservation={checkInTarget}
                open={checkInTarget !== null}
                onClose={() => setCheckInTarget(null)}
            />

            {/* Shared Reception Check-Out Modal */}
            <CheckOutModal
                reservation={checkOutTarget}
                canOverride={canManage}
                open={checkOutTarget !== null}
                onClose={() => setCheckOutTarget(null)}
            />

            {/* Cancel Reservation Confirmation Dialog */}
            <Dialog open={cancelTarget !== null} onOpenChange={(open) => !open && setCancelTarget(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg text-foreground">Cancel Reservation</DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Are you sure you want to cancel reservation{' '}
                            <strong className="text-foreground">{cancelTarget?.reservation_number}</strong>?
                            This action will release room allocation and mark the booking as cancelled.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button variant="outline" size="sm" onClick={() => setCancelTarget(null)}>
                            Keep Reservation
                        </Button>
                        {cancelTarget && (
                            <Form {...cancel.form(cancelTarget.id)} onSuccess={() => setCancelTarget(null)}>
                                <Button type="submit" size="sm" variant="destructive" className="bg-destructive hover:bg-destructive/90">
                                    Confirm Cancellation
                                </Button>
                            </Form>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

ReservationsIndex.layout = {
    breadcrumbs: [{ title: 'Reservations', href: ReservationController.index() }],
};
