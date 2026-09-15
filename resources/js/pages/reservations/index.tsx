import { Form, Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    LogIn,
    LogOut,
    Plus,
    Search,
    X,
} from 'lucide-react';
import { useState } from 'react';
import ReservationController, {
    cancel,
    create,
    edit,
    index,
    show,
} from '@/actions/App/Http/Controllers/ReservationController';
import { checkIn, checkOut } from '@/actions/App/Http/Controllers/CheckInOutController';
import Heading from '@/components/heading';
import RoomImage from '@/components/room-image';
import ReservationStatusBadge from '@/components/reservation-status-badge';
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
import type { Reservation, ReservationFilters, ReservationStatus } from '@/types';

type Summary = {
    today_arrivals: number;
    today_departures: number;
    confirmed_count: number;
    checked_in_count: number;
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
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatCurrency = (val: string | number) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

function SummaryTile({
    label,
    value,
}: {
    label: string;
    value: number;
}) {
    return (
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-[0_4px_24px_rgba(15,28,46,0.03)]">
            <span className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                {label}
            </span>
            <span className="mt-2 block font-serif text-3xl font-normal text-foreground tabular-nums">
                {value}
            </span>
        </div>
    );
}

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

    function applyFilters(newSearch = search, newStatus = status, newCheckIn = checkInDate) {
        setIsSearching(true);

        const query: Record<string, string> = {};
        if (newSearch) query.search = newSearch;
        if (newStatus) query.status = newStatus;
        if (newCheckIn) query.check_in_date = newCheckIn;

        router.get(index.url({ query }), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    function clearFilters() {
        setSearch('');
        setStatus('');
        setCheckInDate('');
        setIsSearching(true);
        router.get(index.url(), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    const hasActiveFilters = Boolean(search || status || checkInDate);

    return (
        <>
            <Head title="Reservations" />
            <div className="mx-auto w-full max-w-[1440px] space-y-8 p-4 sm:p-6 lg:space-y-10 lg:p-8">

                <Heading
                    eyebrow="Reservations"
                    title="All Reservations"
                    description="Guest stays, dates, status, and payment balance."
                    actions={
                        canManage ? (
                            <Button asChild>
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    New Reservation
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                {/* Operational summary */}
                <div className="grid grid-cols-2 gap-0 overflow-hidden rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:grid-cols-4 sm:divide-x">
                    <SummaryTile label="Today's Arrivals" value={summary.today_arrivals} />
                    <SummaryTile label="Today's Departures" value={summary.today_departures} />
                    <SummaryTile label="Confirmed" value={summary.confirmed_count} />
                    <SummaryTile label="Checked In" value={summary.checked_in_count} />
                </div>

                {/* Filters */}
                <form
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)] md:flex-row md:items-center"
                    onSubmit={(e) => {
                        e.preventDefault();
                        applyFilters();
                    }}
                >
                    <div className="relative min-w-0 flex-1">
                        <span className="sr-only">Search reservations</span>
                        <Search className="text-muted-foreground absolute top-3 left-3.5 size-4" />
                        <Input
                            name="search"
                            className="pl-10"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search reservations..."
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters(search, e.target.value, checkInDate);
                            }}
                            className="hms-select md:w-40"
                            aria-label="Filter by status"
                        >
                            <option value="">All statuses</option>
                            {statuses.map((s) => (
                                <option key={s} value={s}>
                                    {s.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                                </option>
                            ))}
                        </select>

                        <Input
                            type="date"
                            value={checkInDate}
                            onChange={(e) => {
                                setCheckInDate(e.target.value);
                                applyFilters(search, status, e.target.value);
                            }}
                            className="h-11 w-40 text-sm"
                            aria-label="Filter check-in date"
                        />

                        <Button type="submit" variant="outline" size="sm">
                            Search
                        </Button>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={clearFilters}
                                className="text-muted-foreground"
                            >
                                <X className="size-4" />
                                Clear
                            </Button>
                        )}
                    </div>
                </form>

                {/* Reservations Table */}
                <div>
                    {isSearching ? (
                        <div className="flex min-h-48 flex-col justify-center gap-3 rounded-2xl border border-border bg-card px-6 py-10 shadow-[0_4px_24px_rgba(15,28,46,0.03)]" aria-hidden="true">
                            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
                            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
                            <div className="h-3 w-2/5 animate-pulse rounded bg-muted" />
                        </div>
                    ) : reservations.data.length === 0 ? (
                        <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-[0_4px_24px_rgba(15,28,46,0.03)]">
                            <p className="font-serif text-xl text-foreground">No reservations found</p>
                            <p className="mt-2 text-sm text-muted-foreground">
                                {canManage
                                    ? 'Create a reservation or try changing your filters.'
                                    : 'Try changing your search or filters.'}
                            </p>
                        </div>
                    ) : (
                        <>
                        <div className="hidden overflow-x-auto rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)] md:block">
                            <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
                                <thead>
                                    <tr className="border-b border-border bg-brand-ivory-deep/70 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
                                        <th className="px-4 py-3.5">Reservation</th>
                                        <th className="px-4 py-3.5">Guest</th>
                                        <th className="px-4 py-3.5">Room</th>
                                        <th className="px-4 py-3.5">Check-in</th>
                                        <th className="px-4 py-3.5">Check-out</th>
                                        <th className="px-4 py-3.5">Nights</th>
                                        <th className="px-4 py-3.5">Status</th>
                                        <th className="px-4 py-3.5 text-right">Total</th>
                                        <th className="px-4 py-3.5 text-right">Paid</th>
                                        <th className="px-4 py-3.5 text-right">Balance</th>
                                        <th className="px-4 py-3.5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-border divide-y">
                                    {reservations.data.map((res) => {
                                        const remaining = Number(res.remaining_balance ?? res.total_amount);
                                        const isPaid = remaining <= 0;

                                        return (
                                            <tr key={res.id} className="hover:bg-brand-ivory-deep/35 transition-colors">
                                                {/* Reservation # */}
                                                <td className="px-4 py-3">
                                                    <Link href={show(res)} className="text-brand-burgundy font-mono text-xs font-semibold hover:underline">
                                                        {res.reservation_number}
                                                    </Link>
                                                </td>

                                                {/* Guest */}
                                                <td className="px-4 py-3">
                                                    {res.guest ? (
                                                        <div>
                                                            <div className="font-medium">
                                                                {res.guest.first_name} {res.guest.last_name}
                                                            </div>
                                                            {res.guest.email && (
                                                                <div className="text-muted-foreground text-xs">
                                                                    {res.guest.email}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </td>

                                                {/* Room */}
                                                <td className="px-4 py-3">
                                                    {res.room ? (
                                                        <div className="flex items-center gap-2">
                                                            <RoomImage
                                                                src={res.room.image_url}
                                                                alt={`Room ${res.room.room_number}`}
                                                                className="aspect-[4/3] w-12 shrink-0 rounded-sm border border-border"
                                                            />
                                                            <div>
                                                                <span className="font-medium text-foreground">
                                                                    Room {res.room.room_number}
                                                                </span>
                                                                <span className="text-muted-foreground ml-1 text-xs capitalize">
                                                                    {res.room.room_type}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </td>

                                                <td className="px-4 py-3 whitespace-nowrap">{formatDate(res.check_in_date)}</td>
                                                <td className="px-4 py-3 whitespace-nowrap">{formatDate(res.check_out_date)}</td>
                                                <td className="px-4 py-3 tabular-nums">{res.number_of_nights}</td>

                                                {/* Status */}
                                                <td className="px-4 py-3">
                                                    <ReservationStatusBadge status={res.status} />
                                                </td>

                                                <td className="px-4 py-3 text-right font-medium tabular-nums">{formatCurrency(res.total_amount)}</td>
                                                <td className="px-4 py-3 text-right font-medium tabular-nums text-brand-success">{formatCurrency(res.total_paid ?? 0)}</td>
                                                <td className="px-4 py-3 text-right">
                                                    {isPaid ? (
                                                        <span className="text-sm font-medium text-brand-success">Paid</span>
                                                    ) : (
                                                        <span className="font-serif text-base font-medium tabular-nums text-brand-burgundy">{formatCurrency(remaining)}</span>
                                                    )}
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <Button variant="ghost" size="sm" asChild>
                                                            <Link href={show(res)}>View</Link>
                                                        </Button>

                                                        {canManage && res.status === 'confirmed' && (
                                                            <Form {...checkIn.form(res.id)}>
                                                                <Button
                                                                    type="submit"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="text-brand-success hover:bg-brand-success/10 hover:text-brand-success"
                                                                >
                                                                    <LogIn className="size-3.5" />
                                                                    Check In
                                                                </Button>
                                                            </Form>
                                                        )}

                                                        {canManage && res.status === 'checked_in' && (
                                                            <Form {...checkOut.form(res.id)}>
                                                                <Button
                                                                    type="submit"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="text-brand-burgundy hover:bg-brand-burgundy/10 hover:text-brand-burgundy"
                                                                >
                                                                    <LogOut className="size-3.5" />
                                                                    Check Out
                                                                </Button>
                                                            </Form>
                                                        )}

                                                        {canManage &&
                                                            res.status !== 'cancelled' &&
                                                            res.status !== 'checked_in' &&
                                                            res.status !== 'checked_out' && (
                                                                <Button variant="ghost" size="sm" asChild>
                                                                    <Link href={edit(res)}>Edit</Link>
                                                                </Button>
                                                            )}

                                                        {canManage &&
                                                            ['pending', 'confirmed'].includes(res.status) && (
                                                                <Form {...cancel.form(res.id)}>
                                                                    <Button
                                                                        type="submit"
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                        onClick={(e) => {
                                                                            e.preventDefault();
                                                                            setCancelTarget(res);
                                                                        }}
                                                                    >
                                                                        Cancel
                                                                    </Button>
                                                                </Form>
                                                            )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="grid gap-3 md:hidden">
                            {reservations.data.map((res) => {
                                const remaining = Number(res.remaining_balance ?? res.total_amount);
                                const isPaid = remaining <= 0;

                                return (
                                    <article key={res.id} className="rounded-lg border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                                        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                                            <div>
                                                <Link href={show(res)} className="font-mono text-sm font-semibold text-brand-burgundy hover:underline">
                                                    {res.reservation_number}
                                                </Link>
                                                <p className="mt-1 font-medium text-foreground">
                                                    {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest unavailable'}
                                                </p>
                                            </div>
                                            <ReservationStatusBadge status={res.status} />
                                        </div>
                                        <div className="grid grid-cols-2 gap-x-4 gap-y-4 py-4 text-sm">
                                            <div>
                                                <p className="text-xs text-muted-foreground">Room</p>
                                                <p className="mt-1 font-medium">{res.room ? `Room ${res.room.room_number}` : '—'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground">Nights</p>
                                                <p className="mt-1 font-medium tabular-nums">{res.number_of_nights}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground">Check-in</p>
                                                <p className="mt-1 font-medium">{formatDate(res.check_in_date)}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground">Check-out</p>
                                                <p className="mt-1 font-medium">{formatDate(res.check_out_date)}</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 border-y border-border py-3 text-sm">
                                            <div><p className="text-xs text-muted-foreground">Total</p><p className="mt-1 font-medium tabular-nums">{formatCurrency(res.total_amount)}</p></div>
                                            <div><p className="text-xs text-muted-foreground">Paid</p><p className="mt-1 font-medium tabular-nums text-brand-success">{formatCurrency(res.total_paid ?? 0)}</p></div>
                                            <div><p className="text-xs text-muted-foreground">Balance</p><p className={`mt-1 font-medium tabular-nums ${isPaid ? 'text-brand-success' : 'text-brand-burgundy'}`}>{isPaid ? 'Paid' : formatCurrency(remaining)}</p></div>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <Button variant="outline" size="sm" asChild><Link href={show(res)}>View</Link></Button>
                                            {canManage && res.status === 'confirmed' && (
                                                <Form {...checkIn.form(res.id)}><Button type="submit" variant="outline" size="sm" className="text-brand-success hover:bg-brand-success/10 hover:text-brand-success"><LogIn className="size-3.5" />Check In</Button></Form>
                                            )}
                                            {canManage && res.status === 'checked_in' && (
                                                <Form {...checkOut.form(res.id)}><Button type="submit" variant="outline" size="sm" className="text-brand-burgundy hover:bg-brand-burgundy/10 hover:text-brand-burgundy"><LogOut className="size-3.5" />Check Out</Button></Form>
                                            )}
                                            {canManage && res.status !== 'cancelled' && res.status !== 'checked_in' && res.status !== 'checked_out' && <Button variant="ghost" size="sm" asChild><Link href={edit(res)}>Edit</Link></Button>}
                                            {canManage && ['pending', 'confirmed'].includes(res.status) && <Form {...cancel.form(res.id)}><Button type="submit" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={(e) => { e.preventDefault(); setCancelTarget(res); }}>Cancel</Button></Form>}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                        </>
                    )}
                </div>

                {/* Pagination */}
                {reservations.last_page > 1 && (
                    <div className="flex items-center justify-between gap-4 text-sm">
                        <span className="text-muted-foreground">
                            Page {reservations.current_page} of {reservations.last_page} &middot;{' '}
                            {reservations.total} reservations
                        </span>
                        <div className="flex items-center gap-2">
                            {reservations.links.map((link, idx) =>
                                idx === 0 || idx === reservations.links.length - 1 ? (
                                    link.url && (
                                        <Button
                                            key={link.label}
                                            variant="outline"
                                            size="icon"
                                            asChild
                                        >
                                            <Link
                                                href={link.url}
                                                aria-label={idx === 0 ? 'Previous page' : 'Next page'}
                                            >
                                                {idx === 0 ? <ChevronLeft /> : <ChevronRight />}
                                            </Link>
                                        </Button>
                                    )
                                ) : null,
                            )}
                        </div>
                    </div>
                )}
            </div>

            <Dialog open={cancelTarget !== null} onOpenChange={(open) => !open && setCancelTarget(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Cancel reservation</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to cancel{' '}
                            <strong>{cancelTarget?.reservation_number}</strong>? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCancelTarget(null)}>
                            Keep reservation
                        </Button>
                        {cancelTarget && (
                            <Form {...cancel.form(cancelTarget.id)} onSuccess={() => setCancelTarget(null)}>
                                <Button type="submit" variant="destructive">
                                    Cancel reservation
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
