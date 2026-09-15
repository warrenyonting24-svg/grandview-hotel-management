import { Form, Head, router } from '@inertiajs/react';
import { LogIn, LogOut, Search, X } from 'lucide-react';
import { useState } from 'react';
import CheckInOutController, {
    checkIn,
    checkOut,
    index,
} from '@/actions/App/Http/Controllers/CheckInOutController';
import Heading from '@/components/heading';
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
import type { Reservation } from '@/types';

type Props = {
    arrivals: Reservation[];
    departures: Reservation[];
    canManage: boolean;
    filters: { search?: string };
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatCurrency = (val: string | number) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

function EmptyRow({ colSpan, message }: { colSpan: number; message: string }) {
    return (
        <tr>
            <td colSpan={colSpan} className="text-muted-foreground px-4 py-10 text-center text-sm">
                {message}
            </td>
        </tr>
    );
}

export default function CheckInOutIndex({ arrivals, departures, canManage, filters }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [isSearching, setIsSearching] = useState(false);
    const [checkInTarget, setCheckInTarget] = useState<Reservation | null>(null);
    const [checkOutTarget, setCheckOutTarget] = useState<Reservation | null>(null);

    function applySearch(value: string) {
        setIsSearching(true);
        const query: Record<string, string> = {};
        if (value) query.search = value;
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

    const checkInRemaining = checkInTarget
        ? Number(checkInTarget.remaining_balance ?? checkInTarget.total_amount)
        : 0;
    const checkInIsPaid = checkInRemaining <= 0;

    const checkOutRemaining = checkOutTarget
        ? Number(checkOutTarget.remaining_balance ?? checkOutTarget.total_amount)
        : 0;
    const checkOutIsPaid = checkOutRemaining <= 0;

    return (
        <>
            <Head title="Check-in / Check-out" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8">

                <Heading
                    eyebrow="Front Desk"
                    title="Check-in / Check-out"
                    description="Today’s arrivals and departures."
                />

                <form
                    className="flex items-center gap-3 border-y border-border bg-card p-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        applySearch(search);
                    }}
                >
                    <div className="relative flex-1">
                        <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
                        <Input
                            className="pl-9"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by guest name or reservation number…"
                            aria-label="Search front desk"
                        />
                    </div>
                    <Button type="submit" variant="outline" size="sm" disabled={isSearching}>
                        Search
                    </Button>
                    {filters.search && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={clearSearch}
                            className="text-muted-foreground"
                        >
                            <X className="size-4" />
                            Clear
                        </Button>
                    )}
                </form>

                {/* ── Arrivals ── */}
                <section className="space-y-3">
                    <div className="flex items-baseline gap-3 border-b border-border pb-3">
                        <h2 className="font-serif text-xl font-medium text-foreground">Today's Arrivals</h2>
                        <span className="font-mono text-xs text-brand-burgundy">{arrivals.length}</span>
                    </div>

                    <div className="overflow-x-auto border-y border-border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[620px] text-left text-sm">
                                <thead className="bg-muted/50 text-muted-foreground border-b text-xs font-medium uppercase tracking-wide">
                                    <tr>
                                        <th className="px-4 py-3">Guest</th>
                                        <th className="px-4 py-3">Reservation</th>
                                        <th className="px-4 py-3">Room</th>
                                        <th className="px-4 py-3">Check-in</th>
                                        <th className="px-4 py-3">Check-out</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Balance</th>
                                        {canManage && (
                                            <th className="px-4 py-3 text-right">Action</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-border divide-y">
                                    {arrivals.length === 0 ? (
                                        <EmptyRow
                                            colSpan={canManage ? 8 : 7}
                                            message="No arrivals scheduled for today."
                                        />
                                    ) : (
                                        arrivals.map((res) => {
                                            const remaining = Number(res.remaining_balance ?? res.total_amount);
                                            const isPaid = remaining <= 0;
                                            return (
                                                <tr key={res.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-4 py-3">
                                                        <div className="font-medium">
                                                            {res.guest?.first_name} {res.guest?.last_name}
                                                        </div>
                                                        {res.guest?.email && (
                                                            <div className="text-muted-foreground text-xs">
                                                                {res.guest.email}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs font-medium">
                                                        {res.reservation_number}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="font-medium">
                                                            Room {res.room?.room_number}
                                                        </span>
                                                        {res.room?.room_type && (
                                                            <span className="text-muted-foreground ml-1 text-xs capitalize">
                                                                {res.room.room_type}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm">
                                                        {formatDate(res.check_in_date)}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm">
                                                        {formatDate(res.check_out_date)}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <ReservationStatusBadge status={res.status} />
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {isPaid ? (
                                                            <span className="inline-flex items-center rounded-full border border-brand-success/25 bg-brand-success/10 px-2 py-0.5 text-xs font-medium text-brand-success">
                                                                Paid
                                                            </span>
                                                        ) : (
                                                            <div>
                                                                <div className="font-serif text-base font-medium tabular-nums text-brand-burgundy">
                                                                    {formatCurrency(remaining)}
                                                                </div>
                                                                <div className="text-xs text-muted-foreground">
                                                                    due
                                                                </div>
                                                            </div>
                                                        )}
                                                    </td>
                                                    {canManage && (
                                                        <td className="px-4 py-3 text-right">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="border-brand-success/40 text-brand-success hover:bg-brand-success/10"
                                                                onClick={() => setCheckInTarget(res)}
                                                            >
                                                                <LogIn className="size-3.5" />
                                                                Check In
                                                            </Button>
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

                {/* ── Departures ── */}
                <section className="space-y-3">
                    <div className="flex items-baseline gap-3 border-b border-border pb-3">
                        <h2 className="font-serif text-xl font-medium text-foreground">Today's Departures</h2>
                        <span className="font-mono text-xs text-brand-navy">{departures.length}</span>
                    </div>

                    <div className="overflow-x-auto border-y border-border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[620px] text-left text-sm">
                                <thead className="bg-muted/50 text-muted-foreground border-b text-xs font-medium uppercase tracking-wide">
                                    <tr>
                                        <th className="px-4 py-3">Guest</th>
                                        <th className="px-4 py-3">Reservation</th>
                                        <th className="px-4 py-3">Room</th>
                                        <th className="px-4 py-3">Check-in</th>
                                        <th className="px-4 py-3">Check-out</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Balance</th>
                                        {canManage && (
                                            <th className="px-4 py-3 text-right">Action</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-border divide-y">
                                    {departures.length === 0 ? (
                                        <EmptyRow
                                            colSpan={canManage ? 8 : 7}
                                            message="No departures scheduled for today."
                                        />
                                    ) : (
                                        departures.map((res) => {
                                            const remaining = Number(res.remaining_balance ?? res.total_amount);
                                            const isPaid = remaining <= 0;
                                            return (
                                                <tr key={res.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-4 py-3">
                                                        <div className="font-medium">
                                                            {res.guest?.first_name} {res.guest?.last_name}
                                                        </div>
                                                        {res.guest?.email && (
                                                            <div className="text-muted-foreground text-xs">
                                                                {res.guest.email}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs font-medium">
                                                        {res.reservation_number}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="font-medium">
                                                            Room {res.room?.room_number}
                                                        </span>
                                                        {res.room?.room_type && (
                                                            <span className="text-muted-foreground ml-1 text-xs capitalize">
                                                                {res.room.room_type}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm">
                                                        {formatDate(res.check_in_date)}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm">
                                                        {formatDate(res.check_out_date)}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <ReservationStatusBadge status={res.status} />
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {isPaid ? (
                                                            <span className="inline-flex items-center rounded-full border border-brand-success/25 bg-brand-success/10 px-2 py-0.5 text-xs font-medium text-brand-success">
                                                                Paid
                                                            </span>
                                                        ) : (
                                                            <div>
                                                                <div className="font-serif text-base font-medium tabular-nums text-brand-burgundy">
                                                                    {formatCurrency(remaining)}
                                                                </div>
                                                                <div className="text-xs text-muted-foreground">
                                                                    outstanding
                                                                </div>
                                                            </div>
                                                        )}
                                                    </td>
                                                    {canManage && (
                                                        <td className="px-4 py-3 text-right">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="border-brand-burgundy/40 text-brand-burgundy hover:bg-brand-burgundy/10"
                                                                onClick={() => setCheckOutTarget(res)}
                                                            >
                                                                <LogOut className="size-3.5" />
                                                                Check Out
                                                            </Button>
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
            </div>

            {/* ── Check-in dialog ── */}
            <Dialog
                open={checkInTarget !== null}
                onOpenChange={(open) => { if (!open) setCheckInTarget(null); }}
            >
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Confirm Check-in</DialogTitle>
                        <DialogDescription>
                            Check in{' '}
                            <strong>
                                {checkInTarget?.guest?.first_name} {checkInTarget?.guest?.last_name}
                            </strong>{' '}
                            to <strong>Room {checkInTarget?.room?.room_number}</strong>?
                        </DialogDescription>
                    </DialogHeader>

                    {checkInTarget && (
                        <div className="text-muted-foreground grid grid-cols-2 gap-3 rounded-lg border p-3 text-sm">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wide">Check-in</p>
                                <p className="mt-0.5 font-medium text-foreground">
                                    {formatDate(checkInTarget.check_in_date)}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wide">Check-out</p>
                                <p className="mt-0.5 font-medium text-foreground">
                                    {formatDate(checkInTarget.check_out_date)}
                                </p>
                            </div>
                            <div className="col-span-2">
                                <p className="text-xs font-medium uppercase tracking-wide">Balance</p>
                                {checkInIsPaid ? (
                                    <p className="mt-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
                                        Paid in full
                                    </p>
                                ) : (
                                    <p className="mt-0.5 font-semibold text-rose-600 dark:text-rose-400">
                                        {formatCurrency(checkInRemaining)} outstanding
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCheckInTarget(null)}>
                            Cancel
                        </Button>
                        {checkInTarget && (
                            <Form
                                {...checkIn.form(checkInTarget.id)}
                                onSuccess={() => setCheckInTarget(null)}
                            >
                                <Button
                                    type="submit"
                                    className="bg-brand-success text-brand-ivory hover:bg-brand-success/85"
                                >
                                    Confirm Check-in
                                </Button>
                            </Form>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Check-out dialog ── */}
            <Dialog
                open={checkOutTarget !== null}
                onOpenChange={(open) => { if (!open) setCheckOutTarget(null); }}
            >
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Confirm Check-out</DialogTitle>
                        <DialogDescription>
                            Check out{' '}
                            <strong>
                                {checkOutTarget?.guest?.first_name} {checkOutTarget?.guest?.last_name}
                            </strong>{' '}
                            from <strong>Room {checkOutTarget?.room?.room_number}</strong>?
                        </DialogDescription>
                    </DialogHeader>

                    {checkOutTarget && (
                        <div className="text-muted-foreground grid grid-cols-2 gap-3 rounded-lg border p-3 text-sm">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wide">Check-out date</p>
                                <p className="mt-0.5 font-medium text-foreground">
                                    {formatDate(checkOutTarget.check_out_date)}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wide">Room</p>
                                <p className="mt-0.5 font-medium text-foreground">
                                    Room {checkOutTarget.room?.room_number}
                                </p>
                            </div>
                            <div className="col-span-2">
                                <p className="text-xs font-medium uppercase tracking-wide">Balance</p>
                                {checkOutIsPaid ? (
                                    <p className="mt-0.5 font-semibold text-brand-success">
                                        Paid in full
                                    </p>
                                ) : (
                                    <p className="mt-0.5 font-semibold text-brand-burgundy">
                                        {formatCurrency(checkOutRemaining)} outstanding
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCheckOutTarget(null)}>
                            Cancel
                        </Button>
                        {checkOutTarget && (
                            <Form
                                {...checkOut.form(checkOutTarget.id)}
                                onSuccess={() => setCheckOutTarget(null)}
                            >
                                <Button
                                    type="submit"
                                    className="bg-brand-burgundy text-brand-ivory hover:bg-brand-burgundy-hover"
                                >
                                    Confirm Check-out
                                </Button>
                            </Form>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

CheckInOutIndex.layout = {
    breadcrumbs: [{ title: 'Check-in / Check-out', href: CheckInOutController.index() }],
};
