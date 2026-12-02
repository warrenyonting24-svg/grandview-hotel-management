import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowUpRight,
    Calendar,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    Copy,
    CreditCard,
    DollarSign,
    Download,
    Filter,
    Loader2,
    Paperclip,
    Plus,
    Printer,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldAlert,
    Wallet,
    X,
} from 'lucide-react';
import { useId, useState } from 'react';
import GuestController from '@/actions/App/Http/Controllers/GuestController';
import PaymentController, {
    create,
    index,
    receipt,
    show,
} from '@/actions/App/Http/Controllers/PaymentController';
import ReservationController from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import PaymentStatusBadge from '@/components/payment-status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type {
    PaymentFinancialSummary,
    PaymentFilters,
    PaymentListItem,
    PaymentMethodOption,
    PaymentStatusOption,
} from '@/types';

type Props = {
    payments: PaginatedPayments;
    filters: PaymentFilters;
    summary: PaymentFinancialSummary;
    methods: PaymentMethodOption[];
    statuses: PaymentStatusOption[];
    can: {
        create: boolean;
        verify: boolean;
        viewReservations: boolean;
        viewGuests: boolean;
    };
};

type PaginatedPayments = {
    data: PaymentListItem[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

const formatCurrency = (val: string | number) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num)) return '₱0.00';
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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

export default function PaymentsIndex({
    payments,
    filters,
    summary,
    methods,
    statuses,
    can,
}: Props) {
    const [isSearching, setIsSearching] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(Boolean(filters.date_from || filters.date_to || filters.amount_min || filters.amount_max));
    const [copiedId, setCopiedId] = useState<string | null>(null);

    // Form inputs state
    const [search, setSearch] = useState(filters.search ?? '');
    const [paymentMethod, setPaymentMethod] = useState(filters.payment_method ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [paymentDate, setPaymentDate] = useState(filters.payment_date ?? '');
    const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
    const [dateTo, setDateTo] = useState(filters.date_to ?? '');
    const [amountMin, setAmountMin] = useState(filters.amount_min !== undefined ? String(filters.amount_min) : '');
    const [amountMax, setAmountMax] = useState(filters.amount_max !== undefined ? String(filters.amount_max) : '');

    const methodSelectId = useId();
    const statusSelectId = useId();

    function copyToClipboard(text: string) {
        navigator.clipboard.writeText(text).then(() => {
            setCopiedId(text);
            setTimeout(() => setCopiedId(null), 1800);
        });
    }

    function applyFilters(overrideParams: Record<string, string | number | undefined> = {}) {
        setIsSearching(true);

        const query: Record<string, string> = {};
        const activeSearch = overrideParams.search !== undefined ? String(overrideParams.search) : search;
        const activeMethod = overrideParams.payment_method !== undefined ? String(overrideParams.payment_method) : paymentMethod;
        const activeStatus = overrideParams.status !== undefined ? String(overrideParams.status) : status;
        const activeDate = overrideParams.payment_date !== undefined ? String(overrideParams.payment_date) : paymentDate;
        const activeDateFrom = overrideParams.date_from !== undefined ? String(overrideParams.date_from) : dateFrom;
        const activeDateTo = overrideParams.date_to !== undefined ? String(overrideParams.date_to) : dateTo;
        const activeAmountMin = overrideParams.amount_min !== undefined ? String(overrideParams.amount_min) : amountMin;
        const activeAmountMax = overrideParams.amount_max !== undefined ? String(overrideParams.amount_max) : amountMax;

        if (activeSearch.trim()) query.search = activeSearch.trim();
        if (activeMethod) query.payment_method = activeMethod;
        if (activeStatus) query.status = activeStatus;
        if (activeDate) query.payment_date = activeDate;
        if (activeDateFrom) query.date_from = activeDateFrom;
        if (activeDateTo) query.date_to = activeDateTo;
        if (activeAmountMin) query.amount_min = activeAmountMin;
        if (activeAmountMax) query.amount_max = activeAmountMax;

        router.get(index.url({ query }), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    function clearFilters() {
        setSearch('');
        setPaymentMethod('');
        setStatus('');
        setPaymentDate('');
        setDateFrom('');
        setDateTo('');
        setAmountMin('');
        setAmountMax('');
        setIsSearching(true);
        router.get(index.url(), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    const hasActiveFilters = Boolean(
        search || paymentMethod || status || paymentDate || dateFrom || dateTo || amountMin || amountMax
    );

    return (
        <>
            <Head title="Payments Ledger — Grandview Hotel & Suites" />
            <PageShell>
                {/* Header */}
                <Heading
                    eyebrow="FINANCIAL MANAGEMENT"
                    title="Payments Ledger"
                    description="Real-time transaction tracking, guest folio settlements, and payment verifications."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <a
                                href="/payments/export/csv"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-muted transition-colors"
                            >
                                <Download className="size-3.5 text-muted-foreground" />
                                Export CSV
                            </a>

                            <Button
                                variant="outline"
                                className="border-border/80 bg-card text-foreground hover:bg-muted text-xs font-semibold"
                                asChild
                            >
                                <Link href="/finance/reconciliations">
                                    <Wallet className="size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                                    Cash Reconciliation
                                </Link>
                            </Button>

                            {can.verify && (
                                <Button
                                    variant="outline"
                                    className="border-[#D8B56D]/40 bg-card text-[#8C6D27] hover:bg-[#D8B56D]/10 hover:text-foreground dark:text-[#D8B56D]"
                                    asChild
                                >
                                    <Link href="/payment-verifications">
                                        <Clock className="size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                                        Review Queue
                                        {summary.pending.count > 0 && (
                                            <span className="ml-1 rounded-full bg-[#D8B56D] px-1.5 py-0.2 text-[10px] font-bold text-[#0F1C2E]">
                                                {summary.pending.count}
                                            </span>
                                        )}
                                    </Link>
                                </Button>
                            )}

                            {can.create && (
                                <Button
                                    className="bg-[#851638] text-white hover:bg-[#6c122e] shadow-sm font-semibold"
                                    asChild
                                >
                                    <Link href={create()}>
                                        <Plus className="size-4" />
                                        Record Payment
                                    </Link>
                                </Button>
                            )}
                        </div>
                    }
                />

                {/* 1. FINANCIAL SUMMARY OVERVIEW */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {/* Collected Total */}
                    <div className="relative overflow-hidden rounded-xl border border-border/80 bg-card p-4 shadow-xs transition hover:border-[#D8B56D]/40">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-semibold tracking-wider uppercase text-[11px] text-[#8C6D27] dark:text-[#D8B56D]">Total Collected</span>
                            <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                <DollarSign className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 font-serif text-2xl font-bold tracking-tight text-foreground tabular-nums">
                            {formatCurrency(summary.collected.amount)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{summary.collected.count}</span> settled transactions
                        </p>
                    </div>

                    {/* Today's Collections */}
                    <div className="relative overflow-hidden rounded-xl border border-border/80 bg-card p-4 shadow-xs transition hover:border-[#D8B56D]/40">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-semibold tracking-wider uppercase text-[11px] text-[#8C6D27] dark:text-[#D8B56D]">Collected Today</span>
                            <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                <Calendar className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 font-serif text-2xl font-bold tracking-tight text-foreground tabular-nums">
                            {formatCurrency(summary.today.amount)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{summary.today.count}</span> received today
                        </p>
                    </div>

                    {/* Outstanding Balances */}
                    <div className="relative overflow-hidden rounded-xl border border-border/80 bg-card p-4 shadow-xs transition hover:border-[#D8B56D]/40">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-semibold tracking-wider uppercase text-[11px] text-[#8C6D27] dark:text-[#D8B56D]">Outstanding</span>
                            <div className="flex size-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                <AlertCircle className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 font-serif text-2xl font-bold tracking-tight text-foreground tabular-nums">
                            {formatCurrency(summary.outstanding.amount)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            Across <span className="font-semibold text-amber-600 dark:text-amber-400">{summary.outstanding.count}</span> active folios
                        </p>
                    </div>

                    {/* Pending Verification */}
                    <div className="relative overflow-hidden rounded-xl border border-border/80 bg-card p-4 shadow-xs transition hover:border-[#D8B56D]/40">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-semibold tracking-wider uppercase text-[11px] text-[#8C6D27] dark:text-[#D8B56D]">Pending Review</span>
                            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                <Clock className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 font-serif text-2xl font-bold tracking-tight text-foreground tabular-nums">
                            {formatCurrency(summary.pending.amount)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            <span className="font-semibold text-blue-600 dark:text-blue-400">{summary.pending.count}</span> awaiting verification
                        </p>
                    </div>

                    {/* Refunded Amounts */}
                    <div className="col-span-2 sm:col-span-1 relative overflow-hidden rounded-xl border border-border/80 bg-card p-4 shadow-xs transition hover:border-[#D8B56D]/40">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-semibold tracking-wider uppercase text-[11px] text-[#8C6D27] dark:text-[#D8B56D]">Refunded Total</span>
                            <div className="flex size-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                <RotateCcw className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 font-serif text-2xl font-bold tracking-tight text-foreground tabular-nums">
                            {formatCurrency(summary.refunded.amount)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            <span className="font-semibold text-rose-600 dark:text-rose-400">{summary.refunded.count}</span> refunded records
                        </p>
                    </div>
                </div>

                {/* 2. SEARCH & FILTER TOOLBAR */}
                <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs space-y-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters();
                        }}
                        className="flex flex-col gap-3 lg:flex-row lg:items-center"
                    >
                        {/* Search Input */}
                        <div className="relative min-w-0 flex-1">
                            <label htmlFor="payments_search_input" className="sr-only">
                                Search payments by payment number, reference, guest name or email
                            </label>
                            <Search className="absolute left-3.5 top-3.5 size-4 text-muted-foreground" />
                            <Input
                                id="payments_search_input"
                                name="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by payment reference, guest name, email, or reservation #..."
                                className="h-10.5 pl-10 border-input bg-background text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                            />
                        </div>

                        {/* Quick Method Filter */}
                        <div className="w-full sm:w-auto">
                            <label htmlFor={methodSelectId} className="sr-only">Filter by payment method</label>
                            <select
                                id={methodSelectId}
                                value={paymentMethod}
                                onChange={(e) => {
                                    setPaymentMethod(e.target.value);
                                    applyFilters({ payment_method: e.target.value });
                                }}
                                className="hms-select h-10.5 w-full sm:w-44 border-input bg-background text-sm text-foreground"
                            >
                                <option value="">All payment methods</option>
                                {methods.map((m) => (
                                    <option key={m.value} value={m.value}>
                                        {m.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Quick Status Filter */}
                        <div className="w-full sm:w-auto">
                            <label htmlFor={statusSelectId} className="sr-only">Filter by payment status</label>
                            <select
                                id={statusSelectId}
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilters({ status: e.target.value });
                                }}
                                className="hms-select h-10.5 w-full sm:w-40 border-input bg-background text-sm text-foreground"
                            >
                                <option value="">All statuses</option>
                                {statuses.map((s) => (
                                    <option key={s.value} value={s.value}>
                                        {s.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-2">
                            <Button
                                type="submit"
                                variant="default"
                                size="sm"
                                disabled={isSearching}
                                className="h-10.5 bg-[#851638] text-white hover:bg-[#6c122e] px-4 font-medium"
                            >
                                {isSearching ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Filter className="mr-1.5 size-3.5" />}
                                Filter
                            </Button>

                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowAdvanced(!showAdvanced)}
                                className={cn(
                                    'h-10.5 border-border/80 px-3 text-xs',
                                    showAdvanced ? 'bg-[#D8B56D]/15 text-[#8C6D27] dark:text-[#D8B56D] border-[#D8B56D]/40' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                )}
                            >
                                Range
                                <ChevronDown className={cn('ml-1 size-3.5 transition-transform', showAdvanced && 'rotate-180')} />
                            </Button>

                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={clearFilters}
                                    disabled={isSearching}
                                    className="h-10.5 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
                                    title="Reset all filters"
                                >
                                    <X className="mr-1 size-3.5" />
                                    Reset
                                </Button>
                            )}
                        </div>
                    </form>

                    {/* Advanced range filters */}
                    {showAdvanced && (
                        <div className="grid gap-3 pt-3 border-t border-border/50 sm:grid-cols-2 lg:grid-cols-4 animate-in fade-in-50 duration-150">
                            <div>
                                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                                    Date Range (From)
                                </label>
                                <Input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="h-9.5 text-xs border-input bg-background text-foreground"
                                />
                            </div>

                            <div>
                                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                                    Date Range (To)
                                </label>
                                <Input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="h-9.5 text-xs border-input bg-background text-foreground"
                                />
                            </div>

                            <div>
                                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                                    Min Amount (₱)
                                </label>
                                <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={amountMin}
                                    onChange={(e) => setAmountMin(e.target.value)}
                                    className="h-9.5 text-xs border-input bg-background text-foreground"
                                />
                            </div>

                            <div>
                                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                                    Max Amount (₱)
                                </label>
                                <div className="flex gap-2">
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="No limit"
                                        value={amountMax}
                                        onChange={(e) => setAmountMax(e.target.value)}
                                        className="h-9.5 text-xs border-input bg-background text-foreground flex-1"
                                    />
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => applyFilters()}
                                        className="h-9.5 bg-[#851638] text-white hover:bg-[#6c122e] px-3 text-xs"
                                    >
                                        Apply
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* 3. PAYMENTS TABLE */}
                <div className={cn('transition-opacity duration-150', isSearching && 'opacity-60 pointer-events-none')}>
                    {payments.data.length === 0 ? (
                        <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-border/80 bg-card px-6 py-12 text-center shadow-xs">
                            <div className="flex size-12 items-center justify-center rounded-full bg-muted/40 text-muted-foreground mb-3">
                                <DollarSign className="size-6 text-[#8C6D27] dark:text-[#D8B56D]" />
                            </div>
                            <p className="font-serif text-xl font-medium text-foreground">No payment records found</p>
                            <p className="mt-1 max-w-md text-sm text-muted-foreground">
                                {hasActiveFilters
                                    ? 'No payments match your active filters. Try adjusting the search keywords, payment status, or date range.'
                                    : 'There are no payments recorded in the hotel management ledger yet.'}
                            </p>
                            {hasActiveFilters && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={clearFilters}
                                    className="mt-4 border-border/80 text-foreground hover:bg-muted"
                                >
                                    <RefreshCw className="mr-1.5 size-3.5" />
                                    Clear all filters
                                </Button>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* Desktop Table */}
                            <div className="hidden overflow-x-auto rounded-xl border border-border/80 bg-card shadow-xs md:block">
                                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-border/80 bg-muted/40 text-[11px] font-semibold tracking-wider text-[#8C6D27] dark:text-[#D8B56D] uppercase">
                                            <th className="whitespace-nowrap px-3 py-3">Payment Ref</th>
                                            <th className="px-3 py-3">Guest</th>
                                            <th className="whitespace-nowrap px-3 py-3">Reservation</th>
                                            <th className="whitespace-nowrap px-3 py-3 text-right">Amount (₱)</th>
                                            <th className="whitespace-nowrap px-3 py-3">Method</th>
                                            <th className="whitespace-nowrap px-3 py-3">Date</th>
                                            <th className="whitespace-nowrap px-3 py-3">Status</th>
                                            <th className="px-3 py-3">Recorded By</th>
                                            <th className="whitespace-nowrap px-3 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {payments.data.map((payment) => (
                                            <tr
                                                key={payment.id}
                                                className="transition-colors hover:bg-muted/30 group"
                                            >
                                                {/* Payment Reference */}
                                                <td className="whitespace-nowrap px-3 py-3">
                                                    <div className="flex items-center gap-1.5">
                                                        <Link
                                                            href={show(payment.id)}
                                                            className="whitespace-nowrap font-mono text-sm font-semibold text-foreground group-hover:text-[#851638] dark:group-hover:text-[#D8B56D] transition-colors"
                                                        >
                                                            {payment.payment_number}
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => copyToClipboard(payment.payment_number)}
                                                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition"
                                                            title="Copy payment number"
                                                        >
                                                            {copiedId === payment.payment_number ? (
                                                                <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                            ) : (
                                                                <Copy className="size-3.5" />
                                                            )}
                                                        </button>
                                                        {payment.has_proof && (
                                                            <span title="Proof attachment available" className="text-[#8C6D27] dark:text-[#D8B56D]">
                                                                <Paperclip className="size-3.5" />
                                                            </span>
                                                        )}
                                                    </div>
                                                    {payment.reference_number && (
                                                        <p className="font-mono text-[11px] text-muted-foreground">
                                                            Txn: {payment.reference_number}
                                                        </p>
                                                    )}
                                                </td>

                                                {/* Guest */}
                                                <td className="px-4 py-3.5">
                                                    {payment.guest ? (
                                                        <div>
                                                            {can.viewGuests ? (
                                                                <Link
                                                                    href={GuestController.show(payment.guest.id)}
                                                                    className="font-medium text-foreground hover:text-[#851638] dark:hover:text-[#D8B56D] hover:underline"
                                                                >
                                                                    {payment.guest.name}
                                                                </Link>
                                                            ) : (
                                                                <span className="font-medium text-foreground">
                                                                    {payment.guest.name}
                                                                </span>
                                                            )}
                                                            {payment.guest.email && (
                                                                <p className="text-[11px] text-muted-foreground truncate max-w-[160px]">
                                                                    {payment.guest.email}
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </td>

                                                {/* Reservation */}
                                                <td className="px-4 py-3.5">
                                                    {payment.reservation ? (
                                                        <div>
                                                            {can.viewReservations ? (
                                                                <Link
                                                                    href={ReservationController.show(payment.reservation.id)}
                                                                    className="font-mono text-xs font-semibold text-foreground hover:text-[#851638] dark:hover:text-[#D8B56D] hover:underline flex items-center gap-1"
                                                                >
                                                                    {payment.reservation.reservation_number}
                                                                    <ArrowUpRight className="size-3 opacity-60" />
                                                                </Link>
                                                            ) : (
                                                                <span className="font-mono text-xs text-foreground">
                                                                    {payment.reservation.reservation_number}
                                                                </span>
                                                            )}
                                                            {payment.reservation.room_number && (
                                                                <p className="text-[11px] text-muted-foreground">
                                                                    Room {payment.reservation.room_number}
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </td>

                                                {/* Amount */}
                                                <td className="whitespace-nowrap px-3 py-3 text-right font-serif text-base font-semibold tabular-nums text-foreground">
                                                    {formatCurrency(payment.amount)}
                                                </td>

                                                {/* Method */}
                                                <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
                                                    <span className="inline-flex items-center gap-1 rounded bg-muted/60 px-2 py-0.8 text-xs font-medium text-foreground border border-border/60">
                                                        <CreditCard className="size-3 text-[#8C6D27] dark:text-[#D8B56D]" />
                                                        {payment.payment_method_label}
                                                    </span>
                                                </td>

                                                {/* Payment Date */}
                                                <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
                                                    {formatDate(payment.payment_date)}
                                                </td>

                                                {/* Status */}
                                                <td className="whitespace-nowrap px-3 py-3">
                                                    <PaymentStatusBadge status={payment.status} />
                                                </td>

                                                {/* Recorded By */}
                                                <td className="px-3 py-3 text-xs text-muted-foreground">
                                                    {payment.recorded_by?.name ? (
                                                        <span className="font-medium text-foreground">
                                                            {payment.recorded_by.name}
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground italic">System / Self</span>
                                                    )}
                                                </td>

                                                {/* Actions */}
                                                <td className="whitespace-nowrap px-3 py-3 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-8 border-border/80 text-xs text-foreground hover:bg-muted hover:border-[#D8B56D]/50"
                                                            asChild
                                                        >
                                                            <Link href={show(payment.id)}>
                                                                View
                                                            </Link>
                                                        </Button>

                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-8 text-muted-foreground hover:text-foreground hover:bg-muted"
                                                            title="Print receipt"
                                                            asChild
                                                        >
                                                            <Link href={receipt(payment.id)}>
                                                                <Printer className="size-3.5" />
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile Card Layout */}
                            <div className="grid gap-3 md:hidden">
                                {payments.data.map((payment) => (
                                    <div
                                        key={payment.id}
                                        className="rounded-xl border border-border/80 bg-card p-4 shadow-xs space-y-3"
                                    >
                                        <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-3">
                                            <div>
                                                <div className="flex items-center gap-1.5">
                                                    <Link
                                                        href={show(payment.id)}
                                                        className="font-mono text-sm font-bold text-foreground hover:text-[#851638] dark:hover:text-[#D8B56D]"
                                                    >
                                                        {payment.payment_number}
                                                    </Link>
                                                    {payment.has_proof && (
                                                        <Paperclip className="size-3 text-[#8C6D27] dark:text-[#D8B56D]" />
                                                    )}
                                                </div>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    {payment.guest?.name ?? 'Guest unavailable'}
                                                </p>
                                            </div>
                                            <PaymentStatusBadge status={payment.status} />
                                        </div>

                                        <div className="grid grid-cols-2 gap-3 text-xs">
                                            <div>
                                                <span className="text-muted-foreground block text-[10px] uppercase">Amount</span>
                                                <span className="font-serif text-lg font-bold text-foreground tabular-nums">
                                                    {formatCurrency(payment.amount)}
                                                </span>
                                            </div>

                                            <div>
                                                <span className="text-muted-foreground block text-[10px] uppercase">Method</span>
                                                <span className="font-medium text-foreground">
                                                    {payment.payment_method_label}
                                                </span>
                                            </div>

                                            <div>
                                                <span className="text-muted-foreground block text-[10px] uppercase">Reservation</span>
                                                <span className="font-mono text-foreground">
                                                    {payment.reservation?.reservation_number ?? '—'}
                                                </span>
                                            </div>

                                            <div>
                                                <span className="text-muted-foreground block text-[10px] uppercase">Payment Date</span>
                                                <span className="text-foreground">
                                                    {formatDate(payment.payment_date)}
                                                </span>
                                            </div>

                                            {payment.recorded_by?.name && (
                                                <div className="col-span-2">
                                                    <span className="text-muted-foreground block text-[10px] uppercase">Recorded by</span>
                                                    <span className="text-foreground font-medium">
                                                        {payment.recorded_by.name}
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-3">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-8 text-xs border-border/80 text-foreground hover:bg-muted"
                                                asChild
                                            >
                                                <Link href={receipt(payment.id)}>
                                                    <Printer className="mr-1 size-3.5" />
                                                    Receipt
                                                </Link>
                                            </Button>

                                            <Button
                                                variant="default"
                                                size="sm"
                                                className="h-8 bg-[#851638] text-white hover:bg-[#6c122e] text-xs shadow-xs"
                                                asChild
                                            >
                                                <Link href={show(payment.id)}>
                                                    View Details
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* 4. PAGINATION */}
                {payments.last_page > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground pt-2">
                        <span>
                            Showing <strong className="text-foreground">{payments.from ?? 0}</strong> to{' '}
                            <strong className="text-foreground">{payments.to ?? 0}</strong> of{' '}
                            <strong className="text-foreground">{payments.total}</strong> payments
                        </span>

                        <div className="flex items-center gap-1.5">
                            {payments.links.map((link, idx) => {
                                const isEdge = idx === 0 || idx === payments.links.length - 1;
                                if (!link.url && !link.active) {
                                    return isEdge ? (
                                        <Button
                                            key={idx}
                                            variant="outline"
                                            size="icon"
                                            disabled
                                            className="size-8 border-border/60 opacity-40 text-muted-foreground"
                                        >
                                            {idx === 0 ? <ChevronLeft className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                                        </Button>
                                    ) : null;
                                }

                                if (isEdge) {
                                    return (
                                        <Button
                                            key={idx}
                                            variant="outline"
                                            size="icon"
                                            className="size-8 border-border/80 text-foreground hover:bg-muted hover:border-border"
                                            asChild
                                        >
                                            <Link href={link.url!}>
                                                {idx === 0 ? <ChevronLeft className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                                            </Link>
                                        </Button>
                                    );
                                }

                                return (
                                    <Button
                                        key={idx}
                                        variant={link.active ? 'default' : 'outline'}
                                        size="sm"
                                        className={cn(
                                            'size-8 p-0 text-xs border-border/80',
                                            link.active
                                                ? 'bg-[#851638] text-white hover:bg-[#6c122e]'
                                                : 'text-muted-foreground hover:text-foreground hover:bg-muted hover:border-border'
                                        )}
                                        asChild
                                    >
                                        <Link href={link.url!}>{link.label}</Link>
                                    </Button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </PageShell>
        </>
    );
}

PaymentsIndex.layout = {
    breadcrumbs: [{ title: 'Payments', href: PaymentController.index() }],
};
