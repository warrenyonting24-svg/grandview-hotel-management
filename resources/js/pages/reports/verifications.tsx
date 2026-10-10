import { Head, router } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    Clock,
    CreditCard,
    DollarSign,
    Download,
    Eye,
    FileSpreadsheet,
    Filter,
    Loader2,
    RotateCcw,
    Search,
    ShieldAlert,
    UserCheck,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import PaymentStatusBadge from '@/components/payment-status-badge';
import ReservationStatusBadge from '@/components/reservation-status-badge';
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
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatCurrency, formatDate } from '@/lib/format';
import type { BreadcrumbItem, PaymentMethod, PaymentVerification } from '@/types';

type Props = {
    verifications: {
        data: PaymentVerification[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    filters: {
        search?: string;
        status?: string;
        payment_method?: string;
        verifier_id?: string;
        start_date?: string;
        end_date?: string;
    };
    totals: {
        total_count: number;
        total_amount: number;
        verified_count: number;
        verified_amount: number;
        pending_count: number;
        pending_amount: number;
        rejected_count: number;
        rejected_amount: number;
    };
    paymentMethods: PaymentMethod[];
    verifiers: Array<{ id: number; name: string }>;
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Reports', href: '/reports' },
    { title: 'Payment Verifications Report', href: '/reports/verifications' },
];

export default function VerificationReportPage({
    verifications,
    filters,
    totals,
    paymentMethods,
    verifiers,
}: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [paymentMethod, setPaymentMethod] = useState(filters.payment_method || 'all');
    const [verifierId, setVerifierId] = useState(filters.verifier_id || 'all');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');

    const [selectedVerification, setSelectedVerification] = useState<PaymentVerification | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    const applyFilters = () => {
        router.get(
            '/reports/verifications',
            {
                search: search || undefined,
                status: status === 'all' ? undefined : status,
                payment_method: paymentMethod === 'all' ? undefined : paymentMethod,
                verifier_id: verifierId === 'all' ? undefined : verifierId,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
            }
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        setPaymentMethod('all');
        setVerifierId('all');
        setStartDate('');
        setEndDate('');
        router.get('/reports/verifications', {}, { preserveState: true });
    };

    const handleExportExcel = () => {
        setIsExporting(true);
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        if (status && status !== 'all') params.append('status', status);
        if (paymentMethod && paymentMethod !== 'all') params.append('payment_method', paymentMethod);
        if (verifierId && verifierId !== 'all') params.append('verifier_id', verifierId);
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);

        window.location.href = `/reports/verifications/export?${params.toString()}`;
        setTimeout(() => setIsExporting(false), 2000);
    };

    const getStatusBadge = (verificationStatus: string) => {
        switch (verificationStatus) {
            case 'verified':
                return (
                    <Badge className="border border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        Verified
                    </Badge>
                );
            case 'rejected':
                return (
                    <Badge className="border border-red-600/30 bg-red-600/10 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                        <XCircle className="mr-1 h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                        Rejected
                    </Badge>
                );
            case 'pending':
            default:
                return (
                    <Badge className="border border-amber-600/30 bg-amber-600/10 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                        <Clock className="mr-1 h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        Pending Verification
                    </Badge>
                );
        }
    };

    return (
        <>
            <Head title="Payment Verifications Report - Grandview Hotel & Suites" />

            <PageShell className="space-y-6">
                <Heading
                    title="Payment Verifications Report"
                    description="Comprehensive audit and reconciliation report for hotel payments and staff verifications."
                    actions={
                        <Button
                            onClick={handleExportExcel}
                            disabled={isExporting}
                            className="bg-emerald-700 text-white hover:bg-emerald-800 focus:ring-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-700"
                        >
                            {isExporting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Exporting...
                                </>
                            ) : (
                                <>
                                    <FileSpreadsheet className="mr-2 h-4 w-4" />
                                    Export Excel (.xlsx)
                                </>
                            )}
                        </Button>
                    }
                />
                {/* Metric Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Total In Report
                            </span>
                            <div className="rounded-lg bg-muted p-2 text-foreground">
                                <DollarSign className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="mt-2">
                            <div className="text-2xl font-bold tracking-tight text-foreground">
                                {formatCurrency(totals.total_amount)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Across {totals.total_count} matching verification records
                            </p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-xs dark:border-emerald-900/50 dark:bg-emerald-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                                Verified Volume
                            </span>
                            <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                                <CheckCircle2 className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="mt-2">
                            <div className="text-2xl font-bold tracking-tight text-emerald-900 dark:text-emerald-200">
                                {formatCurrency(totals.verified_amount)}
                            </div>
                            <p className="text-xs text-emerald-700 dark:text-emerald-400">
                                {totals.verified_count} payments confirmed by staff
                            </p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-amber-800 dark:text-amber-400">
                                Pending Verification
                            </span>
                            <div className="rounded-lg bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                                <Clock className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="mt-2">
                            <div className="text-2xl font-bold tracking-tight text-amber-900 dark:text-amber-200">
                                {formatCurrency(totals.pending_amount)}
                            </div>
                            <p className="text-xs text-amber-700 dark:text-amber-400">
                                {totals.pending_count} payments awaiting staff review
                            </p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-red-200/80 bg-red-50/40 p-4 shadow-xs dark:border-red-900/50 dark:bg-red-950/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-red-800 dark:text-red-400">
                                Rejected Volume
                            </span>
                            <div className="rounded-lg bg-red-100 p-2 text-red-700 dark:bg-red-900/60 dark:text-red-300">
                                <XCircle className="h-4 w-4" />
                            </div>
                        </div>
                        <div className="mt-2">
                            <div className="text-2xl font-bold tracking-tight text-red-900 dark:text-red-200">
                                {formatCurrency(totals.rejected_amount)}
                            </div>
                            <p className="text-xs text-red-700 dark:text-red-400">
                                {totals.rejected_count} flagged/invalid submissions
                            </p>
                        </div>
                    </div>
                </div>

                {/* Filter Bar */}
                <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                    <div className="flex flex-col gap-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                            {/* Search */}
                            <div className="lg:col-span-2">
                                <Label htmlFor="search" className="text-xs font-semibold text-muted-foreground">
                                    Search Booking / Guest / Reference
                                </Label>
                                <div className="relative mt-1">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="search"
                                        type="text"
                                        placeholder="Booking reference, guest name, ref..."
                                        className="pl-9 text-sm border-input bg-background text-foreground placeholder:text-muted-foreground"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    />
                                </div>
                            </div>

                            {/* Status Filter */}
                            <div>
                                <Label className="text-xs font-semibold text-muted-foreground">
                                    Verification Status
                                </Label>
                                <div className="mt-1">
                                    <Select value={status} onValueChange={setStatus}>
                                        <SelectTrigger className="text-sm border-input bg-background text-foreground">
                                            <SelectValue placeholder="All Statuses" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Statuses</SelectItem>
                                            <SelectItem value="pending">Pending</SelectItem>
                                            <SelectItem value="verified">Verified</SelectItem>
                                            <SelectItem value="rejected">Rejected</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Payment Method */}
                            <div>
                                <Label className="text-xs font-semibold text-muted-foreground">
                                    Payment Method
                                </Label>
                                <div className="mt-1">
                                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                                        <SelectTrigger className="text-sm border-input bg-background text-foreground">
                                            <SelectValue placeholder="All Methods" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Methods</SelectItem>
                                            {paymentMethods.map((m) => (
                                                <SelectItem key={m} value={m}>
                                                    {m.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Verifier */}
                            <div>
                                <Label className="text-xs font-semibold text-muted-foreground">
                                    Verified By
                                </Label>
                                <div className="mt-1">
                                    <Select value={verifierId} onValueChange={setVerifierId}>
                                        <SelectTrigger className="text-sm border-input bg-background text-foreground">
                                            <SelectValue placeholder="All Verifiers" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Verifiers</SelectItem>
                                            {verifiers.map((v) => (
                                                <SelectItem key={v.id} value={String(v.id)}>
                                                    {v.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Date Presets / Range Actions */}
                            <div className="flex items-end gap-2">
                                <Button
                                    variant="default"
                                    onClick={applyFilters}
                                    className="flex-1 bg-brand-burgundy text-white hover:bg-[#63122B] shadow-xs"
                                >
                                    <Filter className="mr-1.5 h-3.5 w-3.5" />
                                    Filter
                                </Button>
                                <Button
                                    variant="ghost"
                                    onClick={resetFilters}
                                    className="text-muted-foreground hover:text-foreground hover:bg-muted"
                                    title="Reset Filters"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        {/* Date Range Row */}
                        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs border-t border-border">
                            <span className="font-semibold text-muted-foreground flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-[#8C6D27] dark:text-[#D8B56D]" /> Date Range:
                            </span>
                            <div className="flex items-center gap-2">
                                <Input
                                    type="date"
                                    className="h-8 text-xs w-36 border-input bg-background text-foreground"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                />
                                <span className="text-muted-foreground">to</span>
                                <Input
                                    type="date"
                                    className="h-8 text-xs w-36 border-input bg-background text-foreground"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                />
                            </div>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs px-2.5 border-border text-foreground hover:bg-muted"
                                onClick={applyFilters}
                            >
                                Apply Range
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Verifications Data Table */}
                <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-foreground">
                            <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-[#8C6D27] dark:text-[#D8B56D]">
                                <tr>
                                    <th scope="col" className="px-4 py-3.5">ID</th>
                                    <th scope="col" className="px-4 py-3.5">Booking</th>
                                    <th scope="col" className="px-4 py-3.5">Guest / Customer</th>
                                    <th scope="col" className="px-4 py-3.5">Method</th>
                                    <th scope="col" className="px-4 py-3.5">Amount</th>
                                    <th scope="col" className="px-4 py-3.5">Reference</th>
                                    <th scope="col" className="px-4 py-3.5">Status</th>
                                    <th scope="col" className="px-4 py-3.5">Verifier</th>
                                    <th scope="col" className="px-4 py-3.5">Date / Time</th>
                                    <th scope="col" className="px-4 py-3.5 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {verifications.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={10} className="px-4 py-12 text-center">
                                            <div className="flex flex-col items-center justify-center">
                                                <div className="rounded-full bg-muted p-3 text-muted-foreground">
                                                    <Search className="h-6 w-6" />
                                                </div>
                                                <h3 className="mt-3 text-sm font-semibold text-foreground">
                                                    No verification records match your filters
                                                </h3>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    Try adjusting your search criteria, clearing the dates, or resetting the status.
                                                </p>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={resetFilters}
                                                    className="mt-4 border-border text-foreground hover:bg-muted"
                                                >
                                                    Reset All Filters
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    verifications.data.map((verification) => {
                                        const payment = verification.payment;
                                        const reservation = verification.reservation;
                                        const guestName =
                                            reservation?.guest
                                                ? `${reservation.guest.first_name} ${reservation.guest.last_name}`
                                                : reservation?.customer?.name ?? 'Guest';

                                        return (
                                            <tr
                                                key={verification.id}
                                                className="transition-colors hover:bg-muted/40"
                                            >
                                                <td className="px-4 py-3 font-mono text-xs font-bold text-muted-foreground">
                                                    #{verification.id}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="font-mono text-xs font-semibold text-[#8C6D27] dark:text-[#D8B56D]">
                                                        {reservation?.booking_reference ?? '—'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="font-medium text-foreground">
                                                        {guestName}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {reservation?.guest?.email || reservation?.customer?.email || ''}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="inline-flex items-center gap-1.5 capitalize text-xs text-muted-foreground">
                                                        <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                                                        {payment?.payment_method?.replace('_', ' ') ?? '—'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 font-semibold text-foreground">
                                                    {formatCurrency(payment?.amount ?? 0)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="font-mono text-xs text-muted-foreground">
                                                        {payment?.transaction_reference || '—'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {getStatusBadge(verification.status)}
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    {verification.verified_by ? (
                                                        <div className="flex items-center gap-1 text-foreground font-medium">
                                                            <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                                            {verification.verified_by.name}
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground italic">Unassigned</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                                    <div>{formatDate(verification.created_at)}</div>
                                                    {verification.verified_at && (
                                                        <div className="text-[11px] text-muted-foreground">
                                                            Verified: {formatDate(verification.verified_at)}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => setSelectedVerification(verification)}
                                                        className="h-8 px-2 text-muted-foreground hover:text-foreground hover:bg-muted"
                                                    >
                                                        <Eye className="mr-1 h-3.5 w-3.5" />
                                                        Details
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {verifications.last_page > 1 && (
                        <div className="flex items-center justify-between border-t border-border px-4 py-3">
                            <div className="text-xs text-muted-foreground">
                                Showing {verifications.data.length} of {verifications.total} records
                            </div>
                            <div className="flex gap-1">
                                {verifications.links.map((link, idx) => (
                                    <Button
                                        key={idx}
                                        variant={link.active ? 'default' : 'outline'}
                                        size="sm"
                                        disabled={!link.url}
                                        onClick={() => link.url && router.visit(link.url, { preserveState: true })}
                                        className={`h-8 px-3 text-xs ${
                                            link.active
                                                ? 'bg-brand-burgundy text-white hover:bg-[#63122B]'
                                                : 'border-border text-foreground hover:bg-muted'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Verification Detail Dialog */}
                <Dialog
                    open={!!selectedVerification}
                    onOpenChange={(open) => !open && setSelectedVerification(null)}
                >
                    <DialogContent className="max-w-xl border-border bg-card text-foreground">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-lg font-serif text-foreground">
                                Payment Verification Details #{selectedVerification?.id}
                            </DialogTitle>
                            <DialogDescription className="text-muted-foreground">
                                Complete record information and verification audit trail.
                            </DialogDescription>
                        </DialogHeader>

                        {selectedVerification && (
                            <div className="space-y-4 py-2 text-sm">
                                <div className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-muted/30 p-4">
                                    <div>
                                        <span className="text-xs text-muted-foreground uppercase font-semibold">
                                            Booking Reference
                                        </span>
                                        <p className="font-mono font-bold text-foreground">
                                            {selectedVerification.reservation?.booking_reference ?? '—'}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-xs text-muted-foreground uppercase font-semibold">
                                            Verification Status
                                        </span>
                                        <div className="mt-0.5">
                                            {getStatusBadge(selectedVerification.status)}
                                        </div>
                                    </div>
                                    <div>
                                        <span className="text-xs text-muted-foreground uppercase font-semibold">
                                            Payment Amount
                                        </span>
                                        <p className="text-base font-bold text-foreground">
                                            {formatCurrency(selectedVerification.payment?.amount ?? 0)}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-xs text-muted-foreground uppercase font-semibold">
                                            Payment Method
                                        </span>
                                        <p className="capitalize font-medium text-foreground">
                                            {selectedVerification.payment?.payment_method?.replace('_', ' ') ?? '—'}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-xs text-muted-foreground uppercase font-semibold">
                                            Payment Reference
                                        </span>
                                        <p className="font-mono text-foreground">
                                            {selectedVerification.payment?.transaction_reference || 'N/A'}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-xs text-muted-foreground uppercase font-semibold">
                                            Payment Date
                                        </span>
                                        <p className="text-foreground">
                                            {formatDate(selectedVerification.payment?.paid_at || selectedVerification.created_at)}
                                        </p>
                                    </div>
                                </div>

                                {selectedVerification.verified_by && (
                                    <div className="rounded-xl border border-border bg-muted/20 p-3 text-xs">
                                        <div className="font-semibold text-foreground">
                                            Reviewer Information
                                        </div>
                                        <div className="mt-1 text-muted-foreground">
                                            Verified by <span className="font-semibold text-foreground">{selectedVerification.verified_by.name}</span> on{' '}
                                            {selectedVerification.verified_at ? formatDate(selectedVerification.verified_at) : '—'}
                                        </div>
                                    </div>
                                )}

                                {selectedVerification.rejection_reason && (
                                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-300">
                                        <div className="font-semibold">Rejection Reason:</div>
                                        <div className="mt-1">{selectedVerification.rejection_reason}</div>
                                    </div>
                                )}

                                {selectedVerification.notes && (
                                    <div className="rounded-xl border border-border bg-muted/20 p-3 text-xs">
                                        <div className="font-semibold text-foreground">Notes:</div>
                                        <div className="mt-1 text-muted-foreground">{selectedVerification.notes}</div>
                                    </div>
                                )}
                            </div>
                        )}

                        <DialogFooter>
                            <Button variant="outline" className="border-border text-foreground hover:bg-muted" onClick={() => setSelectedVerification(null)}>
                                Close
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </>
    );
}

VerificationReportPage.layout = {
    breadcrumbs,
};
