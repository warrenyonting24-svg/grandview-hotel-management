import { Head, Link, router } from '@inertiajs/react';
import {
    FileText,
    Loader2,
    LogIn,
    LogOut,
    Printer,
    Search,
    UserX,
    X,
} from 'lucide-react';
import { useState } from 'react';
import CheckInOutController, { index } from '@/actions/App/Http/Controllers/CheckInOutController';
import { folio, noShow, registrationCard } from '@/actions/App/Http/Controllers/ReservationController';
import { CheckInModal } from '@/components/check-in-out/check-in-modal';
import { CheckOutModal } from '@/components/check-in-out/check-out-modal';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import ReservationStatusBadge from '@/components/reservation-status-badge';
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
import { formatCurrency, titleize } from '@/lib/format';
import type { Reservation, RoomStatus } from '@/types';

type Props = {
    arrivals: Reservation[];
    departures: Reservation[];
    canManage: boolean;
    canOverride?: boolean;
    filters: { search?: string };
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

function EmptyRow({ colSpan, message }: { colSpan: number; message: string }) {
    return (
        <tr>
            <td colSpan={colSpan} className="text-muted-foreground px-4 py-12 text-center text-xs">
                {message}
            </td>
        </tr>
    );
}

export default function CheckInOutIndex({
    arrivals,
    departures,
    canManage,
    canOverride = false,
    filters,
}: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [isSearching, setIsSearching] = useState(false);
    const [activeTab, setActiveTab] = useState<'all' | 'arrivals' | 'departures'>('all');

    // Shared modal target states
    const [checkInTarget, setCheckInTarget] = useState<Reservation | null>(null);
    const [checkOutTarget, setCheckOutTarget] = useState<Reservation | null>(null);

    // No-Show state
    const [noShowTarget, setNoShowTarget] = useState<Reservation | null>(null);
    const [isMarkingNoShow, setIsMarkingNoShow] = useState(false);
    const [noShowError, setNoShowError] = useState<string | null>(null);

    function applySearch(value: string) {
        setIsSearching(true);
        const query: Record<string, string> = {};
        if (value.trim()) query.search = value.trim();
        router.get(index.url({ query }), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    function clearSearch() {
        setSearch('');
        applySearch('');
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
                    setNoShowError(
                        (errs as Record<string, string>).no_show ||
                            'Failed to mark reservation as no-show.',
                    );
                    setIsMarkingNoShow(false);
                },
            },
        );
    }

    const showArrivals = activeTab === 'all' || activeTab === 'arrivals';
    const showDepartures = activeTab === 'all' || activeTab === 'departures';

    return (
        <>
            <Head title="Reception Desk · Check-in & Check-out" />

            <PageShell width="wide" className="space-y-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        eyebrow="Reception Operations"
                        title="Check-in / Check-out Desk"
                        description="Verify arrivals, register guests, settle folios, and complete departures."
                    />
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.reload({ only: ['arrivals', 'departures'] })}
                            className="gap-1.5"
                        >
                            Refresh Queue
                        </Button>
                    </div>
                </div>

                {/* Search and Tab Selector Bar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                            variant={activeTab === 'all' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setActiveTab('all')}
                            className="text-xs"
                        >
                            All Movements ({arrivals.length + departures.length})
                        </Button>
                        <Button
                            variant={activeTab === 'arrivals' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setActiveTab('arrivals')}
                            className="gap-1.5 text-xs"
                        >
                            <LogIn className="size-3.5" />
                            Arrivals ({arrivals.length})
                        </Button>
                        <Button
                            variant={activeTab === 'departures' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setActiveTab('departures')}
                            className="gap-1.5 text-xs"
                        >
                            <LogOut className="size-3.5" />
                            Departures ({departures.length})
                        </Button>
                    </div>

                    <form
                        className="flex items-center gap-2 sm:w-72"
                        onSubmit={(e) => {
                            e.preventDefault();
                            applySearch(search);
                        }}
                    >
                        <div className="relative flex-1">
                            <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
                            <Input
                                className="pl-9 h-9 text-xs"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search guest or reservation…"
                                aria-label="Search arrivals and departures"
                            />
                        </div>
                        <Button type="submit" variant="secondary" size="sm" className="h-9 text-xs" disabled={isSearching}>
                            {isSearching && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                            Search
                        </Button>
                        {filters.search && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={clearSearch}
                                className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
                            >
                                <X className="size-3.5" />
                            </Button>
                        )}
                    </form>
                </div>

                {/* ── Arrivals Section ── */}
                {showArrivals && (
                    <section aria-labelledby="arrivals-heading" className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-border pb-2.5">
                            <div className="flex items-center gap-2">
                                <LogIn className="size-4 text-brand-burgundy dark:text-rose-400" />
                                <h2 id="arrivals-heading" className="font-serif text-lg font-bold tracking-tight text-foreground">
                                    Today's Arrivals
                                </h2>
                                <Badge variant="secondary" className="font-mono text-xs px-2 py-0">
                                    {arrivals.length}
                                </Badge>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-3">Reservation</th>
                                            <th className="px-4 py-3">Guest Details</th>
                                            <th className="px-4 py-3">Assigned Room</th>
                                            <th className="px-4 py-3">Stay Dates</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3">Folio Balance</th>
                                            {canManage && (
                                                <th className="px-4 py-3 text-right">Reception Action</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {arrivals.length === 0 ? (
                                            <EmptyRow
                                                colSpan={canManage ? 7 : 6}
                                                message="No arrivals scheduled for today matching the filters."
                                            />
                                        ) : (
                                            arrivals.map((res) => {
                                                const remaining = Number(res.remaining_balance ?? res.total_amount);
                                                const isPaid = remaining <= 0;
                                                const room = res.room;
                                                const roomStatus = (room?.status ?? 'available') as RoomStatus;
                                                const isAlreadyCheckedIn = res.status === 'checked_in';

                                                return (
                                                    <tr key={res.id} className="hover:bg-muted/20 transition-colors">
                                                        <td className="px-4 py-3 font-mono font-medium">
                                                            <span className="text-brand-burgundy dark:text-rose-400 font-semibold">
                                                                {res.reservation_number}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="font-semibold text-foreground">
                                                                {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : '—'}
                                                            </div>
                                                            <div className="text-muted-foreground text-[11px]">
                                                                {res.guest?.email || res.guest?.phone || '—'}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-serif font-bold text-foreground">
                                                                    {room ? `Room ${room.room_number}` : 'Unassigned'}
                                                                </span>
                                                                {room && <RoomStatusBadge status={roomStatus} />}
                                                            </div>
                                                            {room?.room_type && (
                                                                <span className="text-muted-foreground text-[11px] capitalize">
                                                                    {titleize(room.room_type)} · Floor {room.floor}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-muted-foreground">
                                                            <div>
                                                                {formatDate(res.check_in_date)} → {formatDate(res.check_out_date)}
                                                            </div>
                                                            <div className="text-[11px]">
                                                                {res.number_of_nights} night(s)
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <ReservationStatusBadge status={res.status} />
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {isPaid ? (
                                                                <span className="inline-flex items-center rounded-md border border-brand-success/25 bg-brand-success/10 px-2 py-0.5 text-[11px] font-medium text-brand-success">
                                                                    Paid in full
                                                                </span>
                                                            ) : (
                                                                <div>
                                                                    <div className="font-serif font-bold text-amber-600 dark:text-amber-400 text-sm">
                                                                        {formatCurrency(remaining)}
                                                                    </div>
                                                                    <div className="text-[10px] text-muted-foreground">
                                                                        due at check-in
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </td>
                                                        {canManage && (
                                                            <td className="px-4 py-3 text-right">
                                                                <div className="flex items-center justify-end gap-1.5">
                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                                                                        asChild
                                                                    >
                                                                        <a
                                                                            href={registrationCard.url(res.id)}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            title="Print Guest Registration Card"
                                                                        >
                                                                            <Printer className="size-3.5" />
                                                                        </a>
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                                                                        asChild
                                                                    >
                                                                        <a
                                                                            href={folio.url(res.id)}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            title="View Guest Folio"
                                                                        >
                                                                            <FileText className="size-3.5" />
                                                                        </a>
                                                                    </Button>

                                                                    {!isAlreadyCheckedIn && (
                                                                        <Button
                                                                            size="sm"
                                                                            className="h-7 px-2.5 text-xs bg-brand-burgundy text-white hover:bg-brand-burgundy-hover gap-1"
                                                                            onClick={() => setCheckInTarget(res)}
                                                                        >
                                                                            <LogIn className="size-3" />
                                                                            Check In
                                                                        </Button>
                                                                    )}

                                                                    {!isAlreadyCheckedIn && (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            className="h-7 px-2 text-xs border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
                                                                            onClick={() => {
                                                                                setNoShowTarget(res);
                                                                                setNoShowError(null);
                                                                            }}
                                                                            title="Mark as No-Show"
                                                                        >
                                                                            <UserX className="size-3" />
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
                    </section>
                )}

                {/* ── Departures Section ── */}
                {showDepartures && (
                    <section aria-labelledby="departures-heading" className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-border pb-2.5">
                            <div className="flex items-center gap-2">
                                <LogOut className="size-4 text-amber-600 dark:text-amber-400" />
                                <h2 id="departures-heading" className="font-serif text-lg font-bold tracking-tight text-foreground">
                                    Today's Departures
                                </h2>
                                <Badge variant="secondary" className="font-mono text-xs px-2 py-0">
                                    {departures.length}
                                </Badge>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-3">Reservation</th>
                                            <th className="px-4 py-3">Guest Details</th>
                                            <th className="px-4 py-3">Room</th>
                                            <th className="px-4 py-3">Stay Dates</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3">Folio Balance</th>
                                            {canManage && (
                                                <th className="px-4 py-3 text-right">Settlement & Check-Out</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {departures.length === 0 ? (
                                            <EmptyRow
                                                colSpan={canManage ? 7 : 6}
                                                message="No departures scheduled for today matching the filters."
                                            />
                                        ) : (
                                            departures.map((res) => {
                                                const remaining = Number(res.remaining_balance ?? res.total_amount);
                                                const isPaid = remaining <= 0;
                                                const isCheckedOut = res.status === 'checked_out';

                                                return (
                                                    <tr key={res.id} className="hover:bg-muted/20 transition-colors">
                                                        <td className="px-4 py-3 font-mono font-medium">
                                                            <span className="text-brand-burgundy dark:text-rose-400 font-semibold">
                                                                {res.reservation_number}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="font-semibold text-foreground">
                                                                {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : '—'}
                                                            </div>
                                                            <div className="text-muted-foreground text-[11px]">
                                                                {res.guest?.email || res.guest?.phone || '—'}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="font-serif font-bold text-foreground">
                                                                {res.room ? `Room ${res.room.room_number}` : '—'}
                                                            </div>
                                                            {res.room?.room_type && (
                                                                <span className="text-muted-foreground text-[11px] capitalize">
                                                                    {titleize(res.room.room_type)}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-muted-foreground">
                                                            <div>
                                                                {formatDate(res.check_in_date)} → {formatDate(res.check_out_date)}
                                                            </div>
                                                            <div className="text-[11px]">
                                                                {res.number_of_nights} night(s)
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <ReservationStatusBadge status={res.status} />
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {isPaid ? (
                                                                <span className="inline-flex items-center rounded-md border border-brand-success/25 bg-brand-success/10 px-2 py-0.5 text-[11px] font-medium text-brand-success">
                                                                    Settled / Paid
                                                                </span>
                                                            ) : (
                                                                <div>
                                                                    <div className="font-serif font-bold text-amber-600 dark:text-amber-400 text-sm">
                                                                        {formatCurrency(remaining)}
                                                                    </div>
                                                                    <div className="text-[10px] text-muted-foreground">
                                                                        outstanding due
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </td>
                                                        {canManage && (
                                                            <td className="px-4 py-3 text-right">
                                                                <div className="flex items-center justify-end gap-1.5">
                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                                                                        asChild
                                                                    >
                                                                        <a
                                                                            href={folio.url(res.id)}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            title="View Guest Folio"
                                                                        >
                                                                            <FileText className="size-3.5" />
                                                                        </a>
                                                                    </Button>

                                                                    {!isCheckedOut && (
                                                                        <Button
                                                                            size="sm"
                                                                            className="h-7 px-2.5 text-xs bg-amber-600 hover:bg-amber-700 text-white gap-1"
                                                                            onClick={() => setCheckOutTarget(res)}
                                                                        >
                                                                            <LogOut className="size-3" />
                                                                            Check Out & Settle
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
                    </section>
                )}

                {/* Shared Reception Modals */}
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

                {/* Mark No-Show Modal */}
                <Dialog open={!!noShowTarget} onOpenChange={(open) => !open && setNoShowTarget(null)}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="font-serif text-lg">Mark Reservation as No-Show</DialogTitle>
                            <DialogDescription className="text-xs">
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

CheckInOutIndex.layout = {
    breadcrumbs: [{ title: 'Check-in / Check-out', href: CheckInOutController.index() }],
};
