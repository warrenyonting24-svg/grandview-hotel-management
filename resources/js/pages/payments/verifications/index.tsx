import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    Calendar,
    CheckCircle2,
    Clock,
    CreditCard,
    ExternalLink,
    Eye,
    FileText,
    Filter,
    History,
    Loader2,
    RotateCcw,
    Search,
    ShieldAlert,
    ShieldCheck,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import PaymentStatusBadge from '@/components/payment-status-badge';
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
import { Textarea } from '@/components/ui/textarea';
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
    paymentMethods: PaymentMethod[];
    verifiers: Array<{ id: number; name: string; role: string }>;
    summaryCounts: {
        all: number;
        pending: number;
        verified: number;
        rejected: number;
    };
    can?: {
        verify: boolean;
    };
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Payments', href: '/payments' },
    { title: 'Payment Verifications', href: '/payment-verifications' },
];

export default function PaymentVerificationsIndex({
    verifications,
    filters,
    paymentMethods,
    verifiers,
    summaryCounts,
    can = { verify: true },
}: Props) {
    // Filter form state
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? 'all');
    const [paymentMethod, setPaymentMethod] = useState(filters.payment_method ?? 'all');
    const [verifierId, setVerifierId] = useState(filters.verifier_id ?? 'all');
    const [startDate, setStartDate] = useState(filters.start_date ?? '');
    const [endDate, setEndDate] = useState(filters.end_date ?? '');
    const [dateError, setDateError] = useState<string | null>(null);

    // Modal states
    const [viewingItem, setViewingItem] = useState<PaymentVerification | null>(null);
    const [approvingItem, setApprovingItem] = useState<PaymentVerification | null>(null);
    const [rejectingItem, setRejectingItem] = useState<PaymentVerification | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const hasActiveFilters = Boolean(
        search ||
        (status && status !== 'all') ||
        (paymentMethod && paymentMethod !== 'all') ||
        (verifierId && verifierId !== 'all') ||
        startDate ||
        endDate
    );

    const applyFilters = (overrides: Record<string, string> = {}) => {
        const targetStartDate = overrides.start_date !== undefined ? overrides.start_date : startDate;
        const targetEndDate = overrides.end_date !== undefined ? overrides.end_date : endDate;

        if (targetStartDate && targetEndDate && targetStartDate > targetEndDate) {
            setDateError('Start date cannot be after end date.');
            return;
        }
        setDateError(null);

        const query: Record<string, string> = {
            search,
            status,
            payment_method: paymentMethod,
            verifier_id: verifierId,
            start_date: targetStartDate,
            end_date: targetEndDate,
            ...overrides,
        };

        // Strip empty or 'all' defaults
        Object.keys(query).forEach((key) => {
            if (!query[key] || query[key] === 'all') {
                delete query[key];
            }
        });

        router.get('/payment-verifications', query, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleFilterSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters();
    };

    const handleClearFilters = () => {
        setSearch('');
        setStatus('all');
        setPaymentMethod('all');
        setVerifierId('all');
        setStartDate('');
        setEndDate('');
        setDateError(null);
        router.get('/payment-verifications', {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleStatusCardClick = (newStatus: string) => {
        setStatus(newStatus);
        applyFilters({ status: newStatus });
    };

    const handleConfirmApprove = () => {
        if (!approvingItem) return;

        setIsSubmitting(true);
        router.patch(
            `/payment-verifications/${approvingItem.id}/approve`,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsSubmitting(false);
                    setApprovingItem(null);
                    if (viewingItem?.id === approvingItem.id) {
                        setViewingItem(null);
                    }
                },
            }
        );
    };

    const handleConfirmReject = () => {
        if (!rejectingItem) return;
        if (!rejectionReason.trim()) {
            return;
        }

        setIsSubmitting(true);
        router.patch(
            `/payment-verifications/${rejectingItem.id}/reject`,
            { rejection_reason: rejectionReason.trim() },
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsSubmitting(false);
                    setRejectingItem(null);
                    setRejectionReason('');
                    if (viewingItem?.id === rejectingItem.id) {
                        setViewingItem(null);
                    }
                },
            }
        );
    };

    return (
        <>
            <Head title="Payment Verifications - Grandview Hotel & Suites" />

            <PageShell width="wide" className="space-y-6">
                {/* 1. Header Row */}
                <Heading
                    eyebrow="FINANCIAL VERIFICATIONS"
                    title="Payment Verifications"
                    description="Audit, review, and verify guest booking deposits and online payments."
                    actions={
                        <div className="flex flex-wrap items-center gap-2.5">
                            <Button asChild variant="outline" className="border-border bg-card text-foreground hover:bg-muted shadow-sm">
                                <a href="/reports/verifications">
                                    <FileText className="mr-2 size-4 text-[#D8B56D]" />
                                    Verification Reports
                                </a>
                            </Button>
                        </div>
                    }
                />

                {/* 2. Responsive 4-Column Summary Cards */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                    {/* All Submissions */}
                    <button
                        type="button"
                        onClick={() => handleStatusCardClick('all')}
                        className={`group relative flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-all ${
                            status === 'all'
                                ? 'border-[#D8B56D] bg-[#D8B56D]/10 shadow-sm ring-1 ring-[#D8B56D]/40'
                                : 'border-border/80 bg-card hover:border-[#D8B56D]/40 hover:bg-muted/30'
                        }`}
                    >
                        <span className="text-[11px] font-semibold tracking-wider uppercase text-muted-foreground">
                            All Submissions
                        </span>
                        <span className="font-serif text-2xl font-bold tracking-tight text-foreground tabular-nums">
                            {summaryCounts.all}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            Total in verification queue
                        </span>
                    </button>

                    {/* Pending Review */}
                    <button
                        type="button"
                        onClick={() => handleStatusCardClick('pending')}
                        className={`group relative flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-all ${
                            status === 'pending'
                                ? 'border-amber-500 bg-amber-500/10 shadow-sm ring-1 ring-amber-500/40'
                                : 'border-border/80 bg-card hover:border-amber-500/40 hover:bg-muted/30'
                        }`}
                    >
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-amber-600 dark:text-amber-400">
                            <Clock className="size-3.5" />
                            Pending Review
                        </span>
                        <span className="font-serif text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400 tabular-nums">
                            {summaryCounts.pending}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            Awaiting staff decision
                        </span>
                    </button>

                    {/* Verified / Approved */}
                    <button
                        type="button"
                        onClick={() => handleStatusCardClick('verified')}
                        className={`group relative flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-all ${
                            status === 'verified'
                                ? 'border-emerald-600 bg-emerald-500/10 shadow-sm ring-1 ring-emerald-500/40'
                                : 'border-border/80 bg-card hover:border-emerald-600/40 hover:bg-muted/30'
                        }`}
                    >
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-3.5" />
                            Verified / Approved
                        </span>
                        <span className="font-serif text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {summaryCounts.verified}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            Settled and confirmed
                        </span>
                    </button>

                    {/* Rejected */}
                    <button
                        type="button"
                        onClick={() => handleStatusCardClick('rejected')}
                        className={`group relative flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-all ${
                            status === 'rejected'
                                ? 'border-rose-600 bg-rose-500/10 shadow-sm ring-1 ring-rose-500/40'
                                : 'border-border/80 bg-card hover:border-rose-600/40 hover:bg-muted/30'
                        }`}
                    >
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-rose-600 dark:text-rose-400">
                            <XCircle className="size-3.5" />
                            Rejected
                        </span>
                        <span className="font-serif text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400 tabular-nums">
                            {summaryCounts.rejected}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            Flagged or returned
                        </span>
                    </button>
                </div>

                {/* 3. Rebuilt Filter Toolbar (2 Balanced Rows) */}
                <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm">
                    <form onSubmit={handleFilterSubmit} className="space-y-3.5">
                        {/* Row 1: Search, Status, Method, Reviewer */}
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                            {/* Search field (Expands to fill available space) */}
                            <div className="relative min-w-0 flex-1">
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    type="text"
                                    placeholder="Search verification ID, booking ref, guest name, or email..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="h-9 w-full bg-background pl-9 text-sm border-border"
                                />
                            </div>

                            {/* Status Filter */}
                            <div className="w-full sm:w-[160px] shrink-0">
                                <Select value={status} onValueChange={(val) => setStatus(val)}>
                                    <SelectTrigger className="h-9 bg-background text-xs border-border">
                                        <SelectValue placeholder="Verification Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Statuses</SelectItem>
                                        <SelectItem value="pending">Pending Review</SelectItem>
                                        <SelectItem value="verified">Verified / Approved</SelectItem>
                                        <SelectItem value="rejected">Rejected</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Payment Method Filter */}
                            <div className="w-full sm:w-[160px] shrink-0">
                                <Select value={paymentMethod} onValueChange={(val) => setPaymentMethod(val)}>
                                    <SelectTrigger className="h-9 bg-background text-xs border-border">
                                        <SelectValue placeholder="Payment Method" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Methods</SelectItem>
                                        {paymentMethods.map((m) => (
                                            <SelectItem key={m} value={m}>
                                                {m.replace('_', ' ').toUpperCase()}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Reviewer Filter */}
                            <div className="w-full sm:w-[170px] shrink-0">
                                <Select value={verifierId} onValueChange={(val) => setVerifierId(val)}>
                                    <SelectTrigger className="h-9 bg-background text-xs border-border">
                                        <SelectValue placeholder="Reviewer" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Reviewers</SelectItem>
                                        {verifiers.map((v) => (
                                            <SelectItem key={v.id} value={String(v.id)}>
                                                {v.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* Row 2: Date Range, Apply Filters, Clear Filters */}
                        <div className="flex flex-col gap-3 border-t border-border/70 pt-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <Calendar className="hidden size-3.5 text-muted-foreground sm:block" />
                                <span className="font-medium text-foreground">Dates:</span>
                                <Input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="h-9 w-full sm:w-36 bg-background text-xs border-border"
                                />
                                <span>to</span>
                                <Input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="h-9 w-full sm:w-36 bg-background text-xs border-border"
                                />
                                {dateError && (
                                    <span className="text-xs text-destructive font-medium ml-1">
                                        {dateError}
                                    </span>
                                )}
                            </div>

                            <div className="flex items-center gap-2 sm:ml-auto">
                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={handleClearFilters}
                                        className="h-9 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <RotateCcw className="mr-1.5 size-3.5" />
                                        Clear Filters
                                    </Button>
                                )}
                                <Button
                                    type="submit"
                                    size="sm"
                                    className="h-9 px-4 text-xs font-semibold uppercase tracking-wider bg-[#851638] text-white hover:bg-[#6c122e] shadow-sm"
                                >
                                    <Filter className="mr-1.5 size-3.5" />
                                    Apply Filters
                                </Button>
                            </div>
                        </div>
                    </form>
                </div>

                {/* 4. Verification Table */}
                <div className="overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm">
                    <div className="overflow-x-auto min-w-0">
                        <table className="w-full min-w-[980px] text-left text-sm border-collapse">
                            <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground select-none">
                                <tr>
                                    <th className="w-[130px] whitespace-nowrap px-4 py-3 sm:px-5">Verification ID</th>
                                    <th className="w-[140px] whitespace-nowrap px-4 py-3 sm:px-5">Booking Ref</th>
                                    <th className="min-w-[190px] max-w-[240px] px-4 py-3 sm:px-5">Customer / Guest</th>
                                    <th className="min-w-[180px] max-w-[240px] px-4 py-3 sm:px-5">Payment Method & Ref</th>
                                    <th className="w-[130px] whitespace-nowrap px-4 py-3 sm:px-5 text-right">Amount</th>
                                    <th className="w-[130px] whitespace-nowrap px-4 py-3 sm:px-5 text-center">Status</th>
                                    <th className="min-w-[160px] px-4 py-3 sm:px-5">Verified By</th>
                                    <th className="w-[140px] whitespace-nowrap px-4 py-3 sm:px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {verifications.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="p-12 text-center text-muted-foreground">
                                            <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2">
                                                <CreditCard className="size-8 text-muted-foreground/60" />
                                                <p className="font-medium text-foreground">No verification records found</p>
                                                <p className="text-xs text-muted-foreground">
                                                    No payments matched your active search and filter parameters.
                                                </p>
                                                {hasActiveFilters && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={handleClearFilters}
                                                        className="mt-2 text-xs"
                                                    >
                                                        Reset All Filters
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    verifications.data.map((item) => (
                                        <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                                            {/* 1. Verification ID */}
                                            <td className="w-[130px] whitespace-nowrap px-4 py-3.5 sm:px-5 font-mono text-xs font-semibold text-foreground">
                                                VER-{String(item.id).padStart(5, '0')}
                                            </td>

                                            {/* 2. Booking Ref */}
                                            <td className="w-[140px] whitespace-nowrap px-4 py-3.5 sm:px-5 font-mono text-xs text-foreground">
                                                <a
                                                    href={`/reservations/${item.reservation_id}`}
                                                    className="font-medium text-[#851638] dark:text-[#D8B56D] hover:underline"
                                                >
                                                    {item.reservation?.reservation_number ?? `RES-${item.reservation_id}`}
                                                </a>
                                                {item.reservation?.room && (
                                                    <div className="text-[11px] text-muted-foreground">
                                                        Room {item.reservation.room.room_number}
                                                    </div>
                                                )}
                                            </td>

                                            {/* 3. Customer / Guest */}
                                            <td className="min-w-[190px] max-w-[240px] px-4 py-3.5 sm:px-5">
                                                <div className="font-medium text-foreground truncate">
                                                    {item.reservation?.guest
                                                        ? `${item.reservation.guest.first_name} ${item.reservation.guest.last_name}`
                                                        : item.reservation?.customer?.name ?? 'Guest'}
                                                </div>
                                                <div className="text-xs text-muted-foreground truncate" title={item.reservation?.guest?.email ?? item.reservation?.customer?.email ?? undefined}>
                                                    {item.reservation?.guest?.email ?? item.reservation?.customer?.email ?? '—'}
                                                </div>
                                            </td>

                                            {/* 4. Payment Method & Ref */}
                                            <td className="min-w-[180px] max-w-[240px] px-4 py-3.5 sm:px-5">
                                                <div className="flex items-center gap-1.5 font-medium text-foreground capitalize">
                                                    <span>{item.payment?.payment_method?.replace('_', ' ') ?? '—'}</span>
                                                    {item.payment?.has_proof && (
                                                        <Badge variant="secondary" className="h-4 px-1 text-[10px] bg-muted text-muted-foreground">
                                                            Proof
                                                        </Badge>
                                                    )}
                                                </div>
                                                {item.payment?.reference_number && (
                                                    <div className="font-mono text-xs text-muted-foreground break-all">
                                                        Ref: {item.payment.reference_number}
                                                    </div>
                                                )}
                                            </td>

                                            {/* 5. Amount */}
                                            <td className="w-[130px] whitespace-nowrap px-4 py-3.5 sm:px-5 text-right font-serif text-sm font-bold tabular-nums text-foreground">
                                                {formatCurrency(item.payment?.amount ?? 0)}
                                            </td>

                                            {/* 6. Status */}
                                            <td className="w-[130px] whitespace-nowrap px-4 py-3.5 sm:px-5 text-center">
                                                {item.status === 'verified' && (
                                                    <Badge variant="outline" className="border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium">
                                                        <CheckCircle2 className="mr-1 size-3" />
                                                        Verified
                                                    </Badge>
                                                )}
                                                {item.status === 'pending' && (
                                                    <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400 font-medium">
                                                        <Clock className="mr-1 size-3" />
                                                        Pending Review
                                                    </Badge>
                                                )}
                                                {item.status === 'rejected' && (
                                                    <Badge variant="outline" className="border-rose-600/30 bg-rose-500/10 text-rose-700 dark:text-rose-400 font-medium">
                                                        <XCircle className="mr-1 size-3" />
                                                        Rejected
                                                    </Badge>
                                                )}
                                            </td>

                                            {/* 7. Verified By */}
                                            <td className="min-w-[160px] px-4 py-3.5 sm:px-5 text-xs text-muted-foreground">
                                                {item.verified_by ? (
                                                    <div>
                                                        <div className="font-medium text-foreground">{item.verified_by.name}</div>
                                                        <div className="text-[11px] text-muted-foreground">{formatDate(item.verified_at)}</div>
                                                    </div>
                                                ) : (
                                                    <span className="italic text-muted-foreground/70 text-[11px]">Awaiting Review</span>
                                                )}
                                            </td>

                                            {/* 8. Actions */}
                                            <td className="w-[140px] whitespace-nowrap px-4 py-3.5 sm:px-5 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-8 px-2 text-xs hover:bg-muted text-muted-foreground hover:text-foreground"
                                                        onClick={() => setViewingItem(item)}
                                                        title="View Verification Details"
                                                    >
                                                        <Eye className="size-3.5 mr-1" />
                                                        Details
                                                    </Button>

                                                    {item.status === 'pending' && can.verify && (
                                                        <>
                                                            <Button
                                                                size="sm"
                                                                variant="default"
                                                                className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 shadow-sm"
                                                                onClick={() => setApprovingItem(item)}
                                                                title="Verify and approve submission"
                                                            >
                                                                Approve
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="destructive"
                                                                className="h-8 text-xs px-2.5 shadow-sm"
                                                                onClick={() => {
                                                                    setRejectingItem(item);
                                                                    setRejectionReason('');
                                                                }}
                                                                title="Reject submission with reason"
                                                            >
                                                                Reject
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {verifications.last_page > 1 && (
                        <div className="border-t border-border p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
                            <div>
                                Showing <span className="font-medium text-foreground">{(verifications.current_page - 1) * verifications.per_page + 1}</span> to{' '}
                                <span className="font-medium text-foreground">{Math.min(verifications.current_page * verifications.per_page, verifications.total)}</span> of{' '}
                                <span className="font-medium text-foreground">{verifications.total}</span> records
                            </div>
                            <div className="flex flex-wrap gap-1">
                                {verifications.links.map((link, idx) => (
                                    <Button
                                        key={idx}
                                        size="sm"
                                        variant={link.active ? 'default' : 'outline'}
                                        disabled={!link.url}
                                        onClick={() => link.url && router.get(link.url, {}, { preserveState: true })}
                                        className="h-8 px-3 text-xs"
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </PageShell>

            {/* 5. Approve Confirmation Dialog */}
            <Dialog open={!!approvingItem} onOpenChange={(open) => !open && setApprovingItem(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                            <ShieldCheck className="size-5" />
                            Approve Payment Verification
                        </DialogTitle>
                        <DialogDescription>
                            Are you sure you want to verify and approve payment{' '}
                            <span className="font-semibold text-foreground">
                                {approvingItem?.payment?.payment_number}
                            </span>
                            ?
                        </DialogDescription>
                    </DialogHeader>

                    {approvingItem && (
                        <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-2 text-xs">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Reservation Ref:</span>
                                <span className="font-mono font-medium text-foreground">
                                    {approvingItem.reservation?.reservation_number}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Customer / Guest:</span>
                                <span className="font-medium text-foreground">
                                    {approvingItem.reservation?.guest
                                        ? `${approvingItem.reservation.guest.first_name} ${approvingItem.reservation.guest.last_name}`
                                        : approvingItem.reservation?.customer?.name ?? 'Guest'}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Payment Method:</span>
                                <span className="font-medium capitalize text-foreground">
                                    {approvingItem.payment?.payment_method?.replace('_', ' ')}
                                </span>
                            </div>
                            <div className="flex justify-between border-t border-border/70 pt-2">
                                <span className="text-muted-foreground">Amount:</span>
                                <span className="font-serif font-bold text-sm text-foreground">
                                    {formatCurrency(approvingItem.payment?.amount ?? 0)}
                                </span>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setApprovingItem(null)}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={handleConfirmApprove}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                                    Verifying...
                                </>
                            ) : (
                                'Confirm & Approve'
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* 6. Rejection Dialog */}
            <Dialog open={!!rejectingItem} onOpenChange={(open) => !open && setRejectingItem(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                            <ShieldAlert className="size-5" />
                            Reject Payment Verification
                        </DialogTitle>
                        <DialogDescription>
                            Please provide a clear reason for rejecting payment{' '}
                            <span className="font-semibold text-foreground">
                                {rejectingItem?.payment?.payment_number}
                            </span>
                            . This reason will be recorded in the audit trail and displayed in guest reports.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 py-2">
                        <Label htmlFor="rejection_reason" className="text-xs font-semibold uppercase">
                            Rejection Reason <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            id="rejection_reason"
                            rows={4}
                            placeholder="e.g. Invalid bank reference number, unverified transfer on portal, or incorrect deposit amount."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            required
                        />
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setRejectingItem(null)}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={handleConfirmReject}
                            disabled={isSubmitting || !rejectionReason.trim()}
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                                    Rejecting...
                                </>
                            ) : (
                                'Confirm Rejection'
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* 7. Comprehensive Details Dialog */}
            <Dialog open={!!viewingItem} onOpenChange={(open) => !open && setViewingItem(null)}>
                <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>
                            Verification Details · VER-{String(viewingItem?.id ?? '').padStart(5, '0')}
                        </DialogTitle>
                        <DialogDescription>
                            Complete audit record, payment parameters, and verification history.
                        </DialogDescription>
                    </DialogHeader>

                    {viewingItem && (
                        <div className="space-y-4 py-2 text-sm">
                            {/* Summary Grid */}
                            <div className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-muted/30 p-4">
                                <div>
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Status</span>
                                    <div className="mt-1">
                                        <PaymentStatusBadge status={viewingItem.payment?.status ?? 'pending'} />
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Amount</span>
                                    <div className="mt-1 font-serif text-lg font-bold text-foreground">
                                        {formatCurrency(viewingItem.payment?.amount ?? 0)}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Payment Method</span>
                                    <div className="mt-1 font-medium capitalize text-foreground">
                                        {viewingItem.payment?.payment_method?.replace('_', ' ')}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Reference Number</span>
                                    <div className="mt-1 font-mono text-foreground">
                                        {viewingItem.payment?.reference_number ?? '—'}
                                    </div>
                                </div>
                            </div>

                            {/* Reservation & Guest Information */}
                            <div className="space-y-2 border-t border-border pt-3">
                                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Reservation & Guest Information
                                </h4>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div>
                                        <span className="text-muted-foreground">Reservation:</span>{' '}
                                        <span className="font-semibold text-foreground">
                                            {viewingItem.reservation?.reservation_number}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Room:</span>{' '}
                                        <span className="font-semibold text-foreground">
                                            Room {viewingItem.reservation?.room?.room_number ?? 'Unassigned'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Guest:</span>{' '}
                                        <span className="font-semibold text-foreground">
                                            {viewingItem.reservation?.guest
                                                ? `${viewingItem.reservation.guest.first_name} ${viewingItem.reservation.guest.last_name}`
                                                : viewingItem.reservation?.customer?.name ?? 'Guest'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Email:</span>{' '}
                                        <span className="font-mono text-foreground">
                                            {viewingItem.reservation?.guest?.email ?? viewingItem.reservation?.customer?.email ?? '—'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Dates:</span>{' '}
                                        <span>
                                            {formatDate(viewingItem.reservation?.check_in_date)} to {formatDate(viewingItem.reservation?.check_out_date)}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Submission Date:</span>{' '}
                                        <span>{formatDate(viewingItem.created_at)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Supporting Payment Evidence */}
                            {viewingItem.payment?.has_proof && (
                                <div className="rounded-xl border border-border bg-card p-3.5 flex items-center justify-between">
                                    <div>
                                        <span className="font-semibold text-xs text-foreground block">
                                            Supporting Payment Evidence Attached
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            Guest uploaded payment receipt slip or transaction confirmation screenshot.
                                        </span>
                                    </div>
                                    <Button asChild size="sm" variant="outline" className="text-xs shrink-0">
                                        <a
                                            href={`/payments/${viewingItem.payment.id}/proof`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <ExternalLink className="mr-1.5 size-3.5" />
                                            View Evidence
                                        </a>
                                    </Button>
                                </div>
                            )}

                            {/* Rejection Reason if any */}
                            {viewingItem.rejection_reason && (
                                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs">
                                    <span className="font-semibold text-destructive uppercase tracking-wider block">
                                        Rejection Reason:
                                    </span>
                                    <p className="mt-1 text-foreground">
                                        {viewingItem.rejection_reason}
                                    </p>
                                </div>
                            )}

                            {/* Reviewer Stamp */}
                            {viewingItem.verified_by && (
                                <div className="rounded-xl border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                                    Review performed by <span className="font-semibold text-foreground">{viewingItem.verified_by.name}</span> on{' '}
                                    <span className="font-semibold text-foreground">{formatDate(viewingItem.verified_at)}</span>.
                                </div>
                            )}

                            {/* Audit Trail */}
                            {viewingItem.audit_logs && viewingItem.audit_logs.length > 0 && (
                                <div className="space-y-2 border-t border-border pt-3">
                                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        <History className="size-3.5" />
                                        Audit History
                                    </h4>
                                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                                        {viewingItem.audit_logs.map((log) => (
                                            <div key={log.id} className="rounded border border-border/60 bg-muted/20 px-2.5 py-1.5 text-xs flex justify-between items-center">
                                                <div>
                                                    <span className="font-medium text-foreground">{log.description ?? log.action}</span>
                                                    {log.user && (
                                                        <span className="text-muted-foreground ml-1.5">by {log.user.name}</span>
                                                    )}
                                                </div>
                                                <span className="text-[11px] text-muted-foreground font-mono shrink-0">
                                                    {formatDate(log.created_at)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter className="gap-2 sm:gap-0">
                        {viewingItem?.status === 'pending' && can.verify && (
                            <div className="flex items-center gap-2 mr-auto">
                                <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                    onClick={() => {
                                        setApprovingItem(viewingItem);
                                    }}
                                >
                                    Approve
                                </Button>
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    className="text-xs"
                                    onClick={() => {
                                        setRejectingItem(viewingItem);
                                        setRejectionReason('');
                                    }}
                                >
                                    Reject
                                </Button>
                            </div>
                        )}
                        <Button variant="outline" onClick={() => setViewingItem(null)}>
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

PaymentVerificationsIndex.layout = {
    breadcrumbs,
};
