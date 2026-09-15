import { Head, Link, router } from '@inertiajs/react';
import { Filter, Printer } from 'lucide-react';
import { useState } from 'react';
import { index as paymentsIndex, show as paymentShow } from '@/actions/App/Http/Controllers/PaymentController';
import ReportsController, { index } from '@/actions/App/Http/Controllers/ReportsController';
import { index as reservationsIndex, show as reservationShow } from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import PaymentStatusBadge from '@/components/payment-status-badge';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type {
    FinancialSummary,
    Payment,
    ReportFilters,
    Reservation,
    ReservationSummary,
    RoomSummary,
} from '@/types';

type Props = {
    filters: ReportFilters;
    reservationSummary: ReservationSummary;
    roomSummary: RoomSummary;
    financialSummary: FinancialSummary | null;
    recentReservations: Reservation[];
    recentPayments: Payment[] | null;
    canViewFinancials: boolean;
    userRole: string;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

const formatCurrency = (val: string | number) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatMethod = (method: string) => {
    switch (method) {
        case 'cash':
            return 'Cash';
        case 'card':
            return 'Card';
        case 'bank_transfer':
            return 'Bank Transfer';
        case 'other':
            return 'Other';
        default:
            return method.replace('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
    }
};

type SummaryCardProps = {
    label: string;
    value: string | number;
    detail?: string;
    accent?: boolean;
};

function SummaryCard({ label, value, detail, accent = false }: SummaryCardProps) {
    return (
        <div className="rounded-2xl border border-border bg-brand-ivory/60 p-4 shadow-[0_4px_20px_rgba(15,28,46,0.03)]">
            <div className={`text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground ${accent ? 'text-brand-burgundy' : ''}`}>
                {label}
            </div>
            <div className="mt-2 font-serif text-[1.75rem] leading-none tracking-tight text-foreground tabular-nums sm:text-[2rem]">
                {value}
            </div>
            {detail ? <div className="mt-2 text-xs text-muted-foreground">{detail}</div> : null}
        </div>
    );
}

export default function ReportsIndex({
    filters,
    reservationSummary,
    roomSummary,
    financialSummary,
    recentReservations,
    recentPayments,
    canViewFinancials,
}: Props) {
    const [fromDate, setFromDate] = useState(filters.from_date);
    const [toDate, setToDate] = useState(filters.to_date);
    const [dateError, setDateError] = useState<string | null>(null);

    function applyFilter(e: React.FormEvent) {
        e.preventDefault();

        if (fromDate && toDate && fromDate > toDate) {
            setDateError('From Date must be on or before To Date.');
            return;
        }

        setDateError(null);

        router.get(
            index.url({
                query: {
                    from_date: fromDate,
                    to_date: toDate,
                },
            }),
            {},
            {
                preserveState: true,
                replace: true,
            },
        );
    }

    return (
        <>
            <Head title="Reports" />
            <PageShell>
                <Heading
                    eyebrow="Finance"
                    title="Reports"
                    description="Reservation, occupancy, and payment summaries for the selected period."
                    actions={
                        <div className="print:hidden">
                            <Button variant="outline" size="sm" onClick={() => window.print()}>
                                <Printer className="size-4" />
                                Print Report
                            </Button>
                        </div>
                    }
                />

                <form
                    onSubmit={applyFilter}
                    className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:flex-row sm:items-end sm:p-5 print:hidden"
                >
                    <div className="grid gap-1.5 sm:w-48">
                        <Label htmlFor="from_date" className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                            From Date
                        </Label>
                        <Input
                            id="from_date"
                            name="from_date"
                            type="date"
                            required
                            value={fromDate}
                            onChange={(e) => {
                                setFromDate(e.target.value);
                                setDateError(null);
                            }}
                            className="h-11 text-sm"
                        />
                    </div>

                    <div className="grid gap-1.5 sm:w-48">
                        <Label htmlFor="to_date" className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                            To Date
                        </Label>
                        <Input
                            id="to_date"
                            name="to_date"
                            type="date"
                            required
                            value={toDate}
                            onChange={(e) => {
                                setToDate(e.target.value);
                                setDateError(null);
                            }}
                            className="h-11 text-sm"
                        />
                    </div>

                    <Button type="submit" size="sm" className="h-11">
                        <Filter className="size-3.5" />
                        Apply Filter
                    </Button>
                </form>

                {dateError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                        {dateError}
                    </div>
                )}

                <div className="text-xs font-medium text-muted-foreground">
                    Reporting Period:{' '}
                    <span className="font-semibold text-foreground">{formatDate(filters.from_date)}</span> to{' '}
                    <span className="font-semibold text-foreground">{formatDate(filters.to_date)}</span>
                </div>

                <section className="space-y-4">
                    <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
                        <h2 className="font-serif text-2xl text-foreground">Reservation Summary</h2>
                        <Button variant="ghost" size="sm" asChild className="w-fit print:hidden">
                            <Link href={reservationsIndex()}>View Reservations</Link>
                        </Button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                        <SummaryCard label="Total" value={reservationSummary.total} />
                        <SummaryCard label="Confirmed" value={reservationSummary.confirmed} />
                        <SummaryCard label="Pending" value={reservationSummary.pending} />
                        <SummaryCard label="Checked In" value={reservationSummary.checked_in} />
                        <SummaryCard label="Checked Out" value={reservationSummary.checked_out} />
                        <SummaryCard label="Cancelled" value={reservationSummary.cancelled} />
                    </div>
                </section>

                <section className="space-y-4">
                    <div className="flex flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
                        <h2 className="font-serif text-2xl text-foreground">Occupancy</h2>
                        <div className="text-xs text-muted-foreground">
                            {roomSummary.total_active} of {roomSummary.total} rooms active
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                        <SummaryCard label="Active" value={roomSummary.total_active} />
                        <SummaryCard label="Available" value={roomSummary.available} />
                        <SummaryCard label="Occupied" value={roomSummary.occupied} />
                        <SummaryCard label="Maintenance" value={roomSummary.maintenance} />
                        <SummaryCard label="Inactive" value={roomSummary.inactive} />
                    </div>
                </section>

                {canViewFinancials && financialSummary && (
                    <section className="space-y-4">
                        <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
                            <h2 className="font-serif text-2xl text-foreground">Financial Summary</h2>
                            <Button variant="ghost" size="sm" asChild className="w-fit print:hidden">
                                <Link href={paymentsIndex()}>View All Payments</Link>
                            </Button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                            <SummaryCard label="Payments" value={financialSummary.total_payments} detail={formatCurrency(financialSummary.total_amount)} />
                            <SummaryCard label="Paid" value={formatCurrency(financialSummary.paid_amount)} />
                            <SummaryCard label="Refunded" value={formatCurrency(financialSummary.refunded_amount)} />
                            <SummaryCard label="Voided" value={formatCurrency(financialSummary.voided_amount)} />
                            <SummaryCard label="Net" value={formatCurrency(financialSummary.net_revenue)} accent />
                        </div>
                    </section>
                )}

                <div className="space-y-6">
                    <section className="space-y-4">
                        <div className="flex items-end justify-between border-b border-border pb-3">
                            <h2 className="font-serif text-2xl text-foreground">Recent Reservations</h2>
                            <span className="text-xs text-muted-foreground">{recentReservations.length} records</span>
                        </div>

                        {recentReservations.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
                                No reservations found for the selected period.
                            </div>
                        ) : (
                            <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                                <table className="w-full min-w-[720px] text-left text-sm">
                                    <thead className="bg-brand-ivory-deep/80 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-3 font-medium">Reservation</th>
                                            <th className="px-4 py-3 font-medium">Guest</th>
                                            <th className="px-4 py-3 font-medium">Room</th>
                                            <th className="px-4 py-3 font-medium">Dates</th>
                                            <th className="px-4 py-3 font-medium">Status</th>
                                            <th className="px-4 py-3 text-right font-medium">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {recentReservations.map((res) => (
                                            <tr key={res.id} className="transition-colors hover:bg-brand-ivory-deep/35">
                                                <td className="px-4 py-3 font-mono font-medium text-brand-burgundy">
                                                    <Link href={reservationShow(res)} className="hover:underline">
                                                        {res.reservation_number}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 font-medium text-foreground">
                                                    {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : '—'}
                                                </td>
                                                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                                                    Room {res.room?.room_number ?? '—'}
                                                </td>
                                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                                    {formatDate(res.check_in_date)} – {formatDate(res.check_out_date)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <ReservationStatusBadge status={res.status} />
                                                </td>
                                                <td className="px-4 py-3 text-right font-semibold text-foreground">
                                                    {formatCurrency(res.total_amount)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {canViewFinancials && recentPayments && (
                        <section className="space-y-4">
                            <div className="flex items-end justify-between border-b border-border pb-3">
                                <h2 className="font-serif text-2xl text-foreground">Recent Payments</h2>
                                <span className="text-xs text-muted-foreground">{recentPayments.length} records</span>
                            </div>

                            {recentPayments.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
                                    No payments found for the selected period.
                                </div>
                            ) : (
                                <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                                    <table className="w-full min-w-[720px] text-left text-sm">
                                        <thead className="bg-brand-ivory-deep/80 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                            <tr>
                                                <th className="px-4 py-3 font-medium">Payment #</th>
                                                <th className="px-4 py-3 font-medium">Guest</th>
                                                <th className="px-4 py-3 font-medium">Method</th>
                                                <th className="px-4 py-3 font-medium">Date</th>
                                                <th className="px-4 py-3 font-medium">Status</th>
                                                <th className="px-4 py-3 text-right font-medium">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {recentPayments.map((payment) => (
                                                <tr key={payment.id} className="transition-colors hover:bg-brand-ivory-deep/35">
                                                    <td className="px-4 py-3 font-mono font-medium text-brand-burgundy">
                                                        <Link href={paymentShow(payment)} className="hover:underline">
                                                            {payment.payment_number}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-3 font-medium text-foreground">
                                                        {payment.reservation?.guest
                                                            ? `${payment.reservation.guest.first_name} ${payment.reservation.guest.last_name}`
                                                            : '—'}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-muted-foreground">
                                                        {formatMethod(payment.payment_method)}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-muted-foreground">
                                                        {formatDate(payment.payment_date)}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <PaymentStatusBadge status={payment.status} />
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-bold text-brand-success">
                                                        {formatCurrency(payment.amount)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}
                </div>
            </PageShell>
        </>
    );
}

ReportsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Reports',
            href: ReportsController.index(),
        },
    ],
};
