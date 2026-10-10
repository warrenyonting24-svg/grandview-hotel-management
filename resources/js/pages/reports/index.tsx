import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowUpRight,
    Calendar,
    CheckCircle2,
    Clock,
    Download,
    FileSpreadsheet,
    FileText,
    Filter,
    Layers,
    Percent,
    Printer,
    UserX,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { index as paymentsIndex, show as paymentShow } from '@/actions/App/Http/Controllers/PaymentController';
import { index } from '@/actions/App/Http/Controllers/ReportsController';
import { index as reservationsIndex, show as reservationShow } from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import PaymentStatusBadge from '@/components/payment-status-badge';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type {
    ArrivalsDeparturesReport,
    FinancialSummary,
    OccupancyReport,
    Payment,
    PaymentReport,
    PerformanceSummary,
    ReportFilters,
    Reservation,
    ReservationSummary,
    RevenueReport,
    RoomSummary,
    RoomTypePerformanceItem,
} from '@/types';

type Props = {
    filters: ReportFilters;
    reservationSummary: ReservationSummary;
    roomSummary: RoomSummary;
    financialSummary: FinancialSummary | null;
    recentReservations: Reservation[];
    recentPayments: Payment[] | null;
    performanceSummary?: PerformanceSummary;
    occupancyReport?: OccupancyReport;
    revenueReport?: RevenueReport | null;
    roomTypePerformance?: RoomTypePerformanceItem[];
    arrivalsDeparturesReport?: ArrivalsDeparturesReport;
    paymentReport?: PaymentReport | null;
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

export default function ReportsIndex({
    filters,
    reservationSummary,
    roomSummary,
    financialSummary,
    recentReservations,
    recentPayments,
    performanceSummary,
    occupancyReport,
    revenueReport,
    roomTypePerformance = [],
    arrivalsDeparturesReport,
    paymentReport,
    canViewFinancials,
}: Props) {
    const [fromDate, setFromDate] = useState(filters.from_date);
    const [toDate, setToDate] = useState(filters.to_date);
    const [dateError, setDateError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'overview' | 'occupancy' | 'room_types' | 'revenue' | 'arrivals_departures' | 'payments'>('overview');

    function applyPreset(preset: string) {
        setDateError(null);
        router.get(
            index.url({
                query: { preset },
            }),
            {},
            { preserveState: true, replace: true }
        );
    }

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
                    preset: 'custom',
                },
            }),
            {},
            {
                preserveState: true,
                replace: true,
            },
        );
    }

    const csvExportUrl = index.url({
        query: {
            from_date: filters.from_date,
            to_date: filters.to_date,
            export: 'csv',
        },
    });

    return (
        <>
            <Head title="Operational Reports & Analytics" />
            <PageShell>
                {/* Print Header */}
                <div className="report-print-header hidden print:block mb-6 border-b pb-4">
                    <div className="flex items-start justify-between">
                        <div>
                            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                                Operational PMS Report & Periodic Ledger
                            </div>
                            <h1 className="font-serif text-2xl font-bold tracking-tight text-slate-950 mt-1">
                                Grandview Hotel & Suites
                            </h1>
                            <p className="text-xs text-slate-600 mt-0.5">
                                Authoritative Daily Occupancy, Room Nights, ADR, RevPAR & Folio Revenue
                            </p>
                        </div>
                        <div className="text-right text-xs leading-relaxed text-slate-600">
                            <div>
                                <span className="font-semibold text-slate-900">Period:</span>{' '}
                                {formatDate(filters.from_date)} – {formatDate(filters.to_date)}
                            </div>
                            <div>
                                <span className="font-semibold text-slate-900">Printed:</span>{' '}
                                {new Date().toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                })}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Top Heading */}
                <div className="print:hidden">
                    <Heading
                        eyebrow="Operations & Finance"
                        title="PMS Reports & Analytics"
                        description="Comprehensive hotel performance: historical occupancy, ADR, RevPAR, folio revenue breakdown, and payment balances."
                        actions={
                            <div className="flex items-center gap-2">
                                <Link
                                    href="/reports/verifications"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-600/20 dark:text-emerald-300"
                                >
                                    <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                    Verifications Report (.xlsx)
                                </Link>
                                <a
                                    href={csvExportUrl}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-sm hover:bg-muted"
                                    download
                                >
                                    <Download className="size-3.5 text-muted-foreground" />
                                    Export CSV
                                </a>
                                <Button variant="outline" size="sm" onClick={() => window.print()}>
                                    <Printer className="size-3.5" />
                                    Print Report
                                </Button>
                            </div>
                        }
                    />
                </div>

                {/* Date Controls & Presets */}
                <div className="rounded-xl border border-border bg-card p-4 shadow-sm print:hidden space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        {/* Quick Presets */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-muted-foreground mr-1">Presets:</span>
                            <Button
                                variant={filters.preset === 'today' ? 'default' : 'outline'}
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => applyPreset('today')}
                            >
                                Today
                            </Button>
                            <Button
                                variant={filters.preset === 'yesterday' ? 'default' : 'outline'}
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => applyPreset('yesterday')}
                            >
                                Yesterday
                            </Button>
                            <Button
                                variant={filters.preset === 'this_week' ? 'default' : 'outline'}
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => applyPreset('this_week')}
                            >
                                This Week
                            </Button>
                            <Button
                                variant={filters.preset === 'this_month' ? 'default' : 'outline'}
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => applyPreset('this_month')}
                            >
                                This Month
                            </Button>
                            <Button
                                variant={filters.preset === 'last_month' ? 'default' : 'outline'}
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => applyPreset('last_month')}
                            >
                                Last Month
                            </Button>
                        </div>

                        {/* Custom Date Form */}
                        <form onSubmit={applyFilter} className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1.5">
                                <Label htmlFor="from_date" className="text-xs text-muted-foreground">From:</Label>
                                <Input
                                    id="from_date"
                                    type="date"
                                    value={fromDate}
                                    onChange={(e) => {
                                        setFromDate(e.target.value);
                                        setDateError(null);
                                    }}
                                    className="h-8 w-36 text-xs"
                                />
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Label htmlFor="to_date" className="text-xs text-muted-foreground">To:</Label>
                                <Input
                                    id="to_date"
                                    type="date"
                                    value={toDate}
                                    onChange={(e) => {
                                        setToDate(e.target.value);
                                        setDateError(null);
                                    }}
                                    className="h-8 w-36 text-xs"
                                />
                            </div>
                            <Button type="submit" size="sm" className="h-8 text-xs">
                                <Filter className="size-3 mr-1" />
                                Apply
                            </Button>
                        </form>
                    </div>

                    {dateError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                            {dateError}
                        </div>
                    )}

                    <div className="text-xs text-muted-foreground pt-1 border-t border-border flex items-center justify-between">
                        <span>
                            Active Scope: <strong className="text-foreground">{formatDate(filters.from_date)}</strong> to <strong className="text-foreground">{formatDate(filters.to_date)}</strong> ({occupancyReport?.days_count ?? 1} calendar {occupancyReport?.days_count === 1 ? 'day' : 'days'})
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            Active Inventory: {occupancyReport?.active_rooms ?? roomSummary.total_active} rooms
                        </span>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="flex items-center gap-1 border-b border-border print:hidden overflow-x-auto pb-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('overview')}
                        className={`px-3 py-2 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
                            activeTab === 'overview'
                                ? 'border-b-2 border-brand-burgundy text-brand-burgundy font-bold'
                                : 'text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Performance Overview
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('occupancy')}
                        className={`px-3 py-2 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
                            activeTab === 'occupancy'
                                ? 'border-b-2 border-brand-burgundy text-brand-burgundy font-bold'
                                : 'text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Occupancy & Daily Room Nights
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('room_types')}
                        className={`px-3 py-2 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
                            activeTab === 'room_types'
                                ? 'border-b-2 border-brand-burgundy text-brand-burgundy font-bold'
                                : 'text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Room Type Performance
                    </button>
                    {canViewFinancials && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('revenue')}
                            className={`px-3 py-2 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
                                activeTab === 'revenue'
                                    ? 'border-b-2 border-brand-burgundy text-brand-burgundy font-bold'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            Revenue & Folio Breakdown
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setActiveTab('arrivals_departures')}
                        className={`px-3 py-2 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
                            activeTab === 'arrivals_departures'
                                ? 'border-b-2 border-brand-burgundy text-brand-burgundy font-bold'
                                : 'text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Arrivals & Departures
                    </button>
                    {canViewFinancials && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('payments')}
                            className={`px-3 py-2 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
                                activeTab === 'payments'
                                    ? 'border-b-2 border-brand-burgundy text-brand-burgundy font-bold'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            Payments & Balances
                        </button>
                    )}
                </div>

                {/* 1. PERFORMANCE OVERVIEW TAB */}
                {(activeTab === 'overview' || activeTab === 'occupancy') && (
                    <div className="space-y-4">
                        {/* Core KPI Metrics Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Occupancy %</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {performanceSummary?.occupancy_rate?.toFixed(1) ?? '0.0'}%
                                </div>
                                <div className="mt-1 text-[11px] text-muted-foreground">
                                    {performanceSummary?.occupied_room_nights ?? 0} / {performanceSummary?.available_room_nights ?? 0} nights
                                </div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">ADR</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {formatCurrency(performanceSummary?.adr ?? 0)}
                                </div>
                                <div className="mt-1 text-[11px] text-muted-foreground">Avg Daily Rate / Occ Night</div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">RevPAR</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {formatCurrency(performanceSummary?.revpar ?? 0)}
                                </div>
                                <div className="mt-1 text-[11px] text-muted-foreground">Rev / Available Night</div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Room Nights</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {performanceSummary?.occupied_room_nights ?? 0}
                                </div>
                                <div className="mt-1 text-[11px] text-muted-foreground">
                                    Vacant: {performanceSummary?.vacant_room_nights ?? 0} nights
                                </div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Total Revenue</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-brand-burgundy">
                                    {formatCurrency(performanceSummary?.total_revenue ?? 0)}
                                </div>
                                <div className="mt-1 text-[11px] text-muted-foreground">
                                    Acc: {formatCurrency(performanceSummary?.accommodation_revenue ?? 0)}
                                </div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Payments Collected</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                                    {formatCurrency(performanceSummary?.payments_collected ?? 0)}
                                </div>
                                <div className="mt-1 text-[11px] text-muted-foreground">
                                    Outstanding: {formatCurrency(performanceSummary?.outstanding_balances ?? 0)}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. OCCUPANCY & DAILY BREAKDOWN */}
                {activeTab === 'occupancy' && occupancyReport && (
                    <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b pb-2">
                            <div>
                                <h3 className="font-serif text-lg font-bold text-foreground">Daily Occupancy & Room Nights Ledger</h3>
                                <p className="text-xs text-muted-foreground">
                                    Actual overnight room-night stays by resident guests across active inventory ({occupancyReport.active_rooms} rooms).
                                </p>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase text-muted-foreground">
                                        <th className="py-2.5 px-3">Date</th>
                                        <th className="py-2.5 px-3 text-right">Available Inventory</th>
                                        <th className="py-2.5 px-3 text-right">Occupied Nights</th>
                                        <th className="py-2.5 px-3 text-right">Vacant Nights</th>
                                        <th className="py-2.5 px-3 text-right">Occupancy %</th>
                                        <th className="py-2.5 px-3 text-right">Accommodation Rev</th>
                                        <th className="py-2.5 px-3 text-right">ADR</th>
                                        <th className="py-2.5 px-3 text-right">RevPAR</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {occupancyReport.daily_breakdown.map((row) => (
                                        <tr key={row.date} className="hover:bg-muted/20">
                                            <td className="py-2 px-3 font-medium text-foreground">{formatDate(row.date)}</td>
                                            <td className="py-2 px-3 text-right tabular-nums">{row.available_rooms}</td>
                                            <td className="py-2 px-3 text-right tabular-nums font-semibold text-foreground">{row.occupied_rooms}</td>
                                            <td className="py-2 px-3 text-right tabular-nums text-muted-foreground">{row.vacant_rooms}</td>
                                            <td className="py-2 px-3 text-right tabular-nums">
                                                <span className={`font-semibold ${row.occupancy_rate >= 70 ? 'text-emerald-600' : 'text-foreground'}`}>
                                                    {row.occupancy_rate.toFixed(1)}%
                                                </span>
                                            </td>
                                            <td className="py-2 px-3 text-right tabular-nums font-medium">{formatCurrency(row.accommodation_revenue)}</td>
                                            <td className="py-2 px-3 text-right tabular-nums">{formatCurrency(row.adr)}</td>
                                            <td className="py-2 px-3 text-right tabular-nums">{formatCurrency(row.revpar)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="border-t-2 font-semibold bg-muted/20 text-foreground">
                                        <td className="py-2.5 px-3">Total / Period Avg</td>
                                        <td className="py-2.5 px-3 text-right">{occupancyReport.available_room_nights}</td>
                                        <td className="py-2.5 px-3 text-right">{occupancyReport.occupied_room_nights}</td>
                                        <td className="py-2.5 px-3 text-right">{occupancyReport.vacant_room_nights}</td>
                                        <td className="py-2.5 px-3 text-right text-brand-burgundy font-bold">{occupancyReport.occupancy_rate.toFixed(1)}%</td>
                                        <td className="py-2.5 px-3 text-right text-brand-burgundy font-bold">{formatCurrency(occupancyReport.accommodation_revenue)}</td>
                                        <td className="py-2.5 px-3 text-right font-bold">{formatCurrency(occupancyReport.adr)}</td>
                                        <td className="py-2.5 px-3 text-right font-bold">{formatCurrency(occupancyReport.revpar)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                )}

                {/* 3. ROOM TYPE PERFORMANCE TAB */}
                {activeTab === 'room_types' && (
                    <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b pb-2">
                            <div>
                                <h3 className="font-serif text-lg font-bold text-foreground">Room Type Operational Performance</h3>
                                <p className="text-xs text-muted-foreground">
                                    Inventory volume, occupied room nights, accommodation revenue, ADR, and RevPAR segmented by room category.
                                </p>
                            </div>
                        </div>

                        {roomTypePerformance.length === 0 ? (
                            <div className="py-8 text-center text-xs text-muted-foreground">No active rooms found.</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase text-muted-foreground">
                                            <th className="py-2.5 px-3">Room Type</th>
                                            <th className="py-2.5 px-3 text-right">Active Rooms</th>
                                            <th className="py-2.5 px-3 text-right">Available Nights</th>
                                            <th className="py-2.5 px-3 text-right">Occupied Nights</th>
                                            <th className="py-2.5 px-3 text-right">Vacant Nights</th>
                                            <th className="py-2.5 px-3 text-right">Occupancy %</th>
                                            <th className="py-2.5 px-3 text-right">Accommodation Rev</th>
                                            <th className="py-2.5 px-3 text-right">ADR</th>
                                            <th className="py-2.5 px-3 text-right">RevPAR</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {roomTypePerformance.map((rt) => (
                                            <tr key={rt.room_type} className="hover:bg-muted/20">
                                                <td className="py-2.5 px-3 font-semibold text-foreground capitalize">
                                                    {rt.room_type.replace('_', ' ')}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums">{rt.room_count}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums">{rt.available_room_nights}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{rt.occupied_room_nights}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">{rt.vacant_room_nights}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                                                    {rt.occupancy_rate.toFixed(1)}%
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-medium text-brand-burgundy">
                                                    {formatCurrency(rt.accommodation_revenue)}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums">{formatCurrency(rt.adr)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-medium">{formatCurrency(rt.revpar)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* 4. REVENUE & FOLIO BREAKDOWN TAB */}
                {activeTab === 'revenue' && canViewFinancials && revenueReport && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Total Folio Revenue</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {formatCurrency(revenueReport.total_revenue)}
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">All active posted charges in period</div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Accommodation Revenue</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-brand-burgundy">
                                    {formatCurrency(revenueReport.accommodation_revenue)}
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">Room stay folio charges</div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Incidental Revenue</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                                    {formatCurrency(revenueReport.incidental_revenue)}
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">Amenities, minibar, dining, services</div>
                            </div>
                        </div>

                        {/* Charges by Category */}
                        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                            <h3 className="font-serif text-lg font-bold text-foreground">Folio Charges by Category</h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase text-muted-foreground">
                                            <th className="py-2 px-3">Charge Category</th>
                                            <th className="py-2 px-3 text-right">Posting Count</th>
                                            <th className="py-2 px-3 text-right">Revenue (PHP)</th>
                                            <th className="py-2 px-3 text-right">% of Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {revenueReport.by_category.map((cat) => {
                                            const pct = revenueReport.total_revenue > 0
                                                ? (cat.total_amount / revenueReport.total_revenue) * 100
                                                : 0;
                                            return (
                                                <tr key={cat.category} className="hover:bg-muted/20">
                                                    <td className="py-2 px-3 font-medium text-foreground">{cat.label}</td>
                                                    <td className="py-2 px-3 text-right tabular-nums">{cat.count}</td>
                                                    <td className="py-2 px-3 text-right tabular-nums font-semibold">
                                                        {formatCurrency(cat.total_amount)}
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums text-muted-foreground">
                                                        {pct.toFixed(1)}%
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="border-t-2 font-semibold bg-muted/20 text-foreground">
                                            <td className="py-2 px-3">Total Active Charges</td>
                                            <td className="py-2 px-3 text-right">
                                                {revenueReport.by_category.reduce((sum, c) => sum + c.count, 0)}
                                            </td>
                                            <td className="py-2 px-3 text-right text-brand-burgundy font-bold">
                                                {formatCurrency(revenueReport.total_revenue)}
                                            </td>
                                            <td className="py-2 px-3 text-right">100.0%</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {revenueReport.voided_charges_count > 0 && (
                                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                                    Excluded {revenueReport.voided_charges_count} voided {revenueReport.voided_charges_count === 1 ? 'charge' : 'charges'} totaling {formatCurrency(revenueReport.voided_charges_amount)} from operational revenue.
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* 5. ARRIVALS & DEPARTURES TAB */}
                {activeTab === 'arrivals_departures' && arrivalsDeparturesReport && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Arrivals in Period</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {arrivalsDeparturesReport.arrivals_count}
                                </div>
                            </div>
                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Departures in Period</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {arrivalsDeparturesReport.departures_count}
                                </div>
                            </div>
                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">No-Shows</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-amber-600">
                                    {arrivalsDeparturesReport.no_shows_count}
                                </div>
                            </div>
                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Cancellations</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-rose-600">
                                    {arrivalsDeparturesReport.cancellations_count}
                                </div>
                            </div>
                        </div>

                        {/* Arrivals List */}
                        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                            <h3 className="font-serif text-base font-bold text-foreground">Arrivals Ledger</h3>
                            {arrivalsDeparturesReport.arrivals_list.length === 0 ? (
                                <div className="py-6 text-center text-xs text-muted-foreground">No arrivals during this period.</div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase text-muted-foreground">
                                                <th className="py-2 px-3">Res #</th>
                                                <th className="py-2 px-3">Guest</th>
                                                <th className="py-2 px-3">Room</th>
                                                <th className="py-2 px-3">Check-In</th>
                                                <th className="py-2 px-3">Check-Out</th>
                                                <th className="py-2 px-3">Status</th>
                                                <th className="py-2 px-3 text-right">Total Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {arrivalsDeparturesReport.arrivals_list.map((res) => (
                                                <tr key={res.id} className="hover:bg-muted/20">
                                                    <td className="py-2 px-3 font-mono font-medium">
                                                        <Link href={reservationShow(res.id)} className="text-brand-burgundy hover:underline">
                                                            {res.reservation_number}
                                                        </Link>
                                                    </td>
                                                    <td className="py-2 px-3 font-medium text-foreground">
                                                        {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'}
                                                    </td>
                                                    <td className="py-2 px-3">
                                                        {res.room ? `${res.room.room_number} (${res.room.room_type})` : 'Unassigned'}
                                                    </td>
                                                    <td className="py-2 px-3">{formatDate(res.check_in_date)}</td>
                                                    <td className="py-2 px-3">{formatDate(res.check_out_date)}</td>
                                                    <td className="py-2 px-3">
                                                        <ReservationStatusBadge status={res.status} />
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums font-semibold">
                                                        {formatCurrency(res.total_amount)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Departures List */}
                        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                            <h3 className="font-serif text-base font-bold text-foreground">Departures Ledger</h3>
                            {arrivalsDeparturesReport.departures_list.length === 0 ? (
                                <div className="py-6 text-center text-xs text-muted-foreground">No departures during this period.</div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase text-muted-foreground">
                                                <th className="py-2 px-3">Res #</th>
                                                <th className="py-2 px-3">Guest</th>
                                                <th className="py-2 px-3">Room</th>
                                                <th className="py-2 px-3">Check-Out</th>
                                                <th className="py-2 px-3">Status</th>
                                                <th className="py-2 px-3 text-right">Remaining Balance</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {arrivalsDeparturesReport.departures_list.map((res) => (
                                                <tr key={res.id} className="hover:bg-muted/20">
                                                    <td className="py-2 px-3 font-mono font-medium">
                                                        <Link href={reservationShow(res.id)} className="text-brand-burgundy hover:underline">
                                                            {res.reservation_number}
                                                        </Link>
                                                    </td>
                                                    <td className="py-2 px-3 font-medium text-foreground">
                                                        {res.guest ? `${res.guest.first_name} ${res.guest.last_name}` : 'Guest'}
                                                    </td>
                                                    <td className="py-2 px-3">
                                                        {res.room ? `${res.room.room_number} (${res.room.room_type})` : 'Unassigned'}
                                                    </td>
                                                    <td className="py-2 px-3">{formatDate(res.check_out_date)}</td>
                                                    <td className="py-2 px-3">
                                                        <ReservationStatusBadge status={res.status} />
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums">
                                                        {(res.remaining_balance ?? 0) > 0 ? (
                                                            <span className="font-semibold text-rose-600">
                                                                {formatCurrency(res.remaining_balance ?? 0)}
                                                            </span>
                                                        ) : (
                                                            <span className="text-emerald-600 font-medium">Settled</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* 6. PAYMENTS & BALANCES TAB */}
                {activeTab === 'payments' && canViewFinancials && paymentReport && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Total Payments Collected</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                                    {formatCurrency(paymentReport.total_collected)}
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">{paymentReport.payments_count} paid transactions</div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Refunded / Voided</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-muted-foreground">
                                    {formatCurrency(paymentReport.refunded_amount + paymentReport.voided_amount)}
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">Refunds: {formatCurrency(paymentReport.refunded_amount)}</div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Net Collections</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-foreground">
                                    {formatCurrency(paymentReport.net_payments)}
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">Gross Paid - Refunds</div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Outstanding Receivables</div>
                                <div className="mt-1 font-serif text-2xl font-bold text-rose-700 dark:text-rose-400">
                                    {formatCurrency(paymentReport.outstanding_balances_total)}
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">{paymentReport.reservations_with_balance_count} reservations with balance</div>
                            </div>
                        </div>

                        {/* Payment Method Breakdown */}
                        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                            <h3 className="font-serif text-base font-bold text-foreground">Collections by Payment Method</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {paymentReport.by_payment_method.map((pm) => (
                                    <div key={pm.method} className="rounded-lg border border-border/70 p-3 bg-muted/20">
                                        <div className="text-xs font-semibold text-muted-foreground uppercase">{pm.label}</div>
                                        <div className="mt-1 text-lg font-bold font-serif text-foreground">
                                            {formatCurrency(pm.total_amount)}
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">{pm.count} {pm.count === 1 ? 'payment' : 'payments'}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Recent Payments in Range */}
                        {recentPayments && recentPayments.length > 0 && (
                            <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-serif text-base font-bold text-foreground">Recent Transactions</h3>
                                    <Button variant="ghost" size="sm" asChild className="text-xs">
                                        <Link href={paymentsIndex()}>All Payments</Link>
                                    </Button>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase text-muted-foreground">
                                                <th className="py-2 px-3">Receipt / Ref</th>
                                                <th className="py-2 px-3">Date</th>
                                                <th className="py-2 px-3">Guest</th>
                                                <th className="py-2 px-3">Method</th>
                                                <th className="py-2 px-3">Status</th>
                                                <th className="py-2 px-3 text-right">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {recentPayments.map((p) => (
                                                <tr key={p.id} className="hover:bg-muted/20">
                                                    <td className="py-2 px-3 font-mono font-medium">
                                                        <Link href={paymentShow(p.id)} className="text-brand-burgundy hover:underline">
                                                            {p.payment_number || `PAY-${p.id}`}
                                                        </Link>
                                                    </td>
                                                    <td className="py-2 px-3">{formatDate(p.payment_date)}</td>
                                                    <td className="py-2 px-3 font-medium text-foreground">
                                                        {p.reservation?.guest
                                                            ? `${p.reservation.guest.first_name} ${p.reservation.guest.last_name}`
                                                            : 'Guest'}
                                                    </td>
                                                    <td className="py-2 px-3 capitalize">{p.payment_method?.replace('_', ' ')}</td>
                                                    <td className="py-2 px-3">
                                                        <PaymentStatusBadge status={p.status} />
                                                    </td>
                                                    <td className="py-2 px-3 text-right tabular-nums font-semibold">
                                                        {formatCurrency(p.amount)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </PageShell>
        </>
    );
}
