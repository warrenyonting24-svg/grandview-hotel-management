import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowDownRight,
    ArrowRight,
    ArrowUpRight,
    Calendar,
    CheckCircle2,
    Clock,
    CreditCard,
    DollarSign,
    Download,
    Eye,
    Filter,
    HelpCircle,
    History,
    Landmark,
    Loader2,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    ShieldAlert,
    ShieldCheck,
    Wallet,
    X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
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
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type {
    CashReconciliationFilters,
    CashReconciliationItem,
    CashReconciliationMetrics,
    PeriodCollectionsSummary,
    ReconciliationTransactionItem,
    TodayCashSummary,
} from '@/types';

type Props = {
    reconciliations: {
        data: CashReconciliationItem[];
        current_page: number;
        last_page: number;
        total: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    filters: CashReconciliationFilters;
    workspace: PeriodCollectionsSummary;
    todaySummary: TodayCashSummary;
    metrics: CashReconciliationMetrics;
    can: {
        reconcile: boolean;
        review: boolean;
        approve: boolean;
        export: boolean;
        viewPayments: boolean;
    };
};

const formatCurrency = (val: string | number | null | undefined) => {
    if (val === null || val === undefined) return '—';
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

export default function CashReconciliationIndex({
    reconciliations,
    filters,
    workspace: initialWorkspace,
    todaySummary,
    metrics,
    can,
}: Props) {
    // Search & History Filters State
    const safeFilters = !Array.isArray(filters) && filters && typeof filters === 'object' ? filters : {};
    const [search, setSearch] = useState(typeof safeFilters.search === 'string' ? safeFilters.search : '');
    const [filterShift, setFilterShift] = useState(typeof safeFilters.shift === 'string' ? safeFilters.shift : 'all');
    const [filterStatus, setFilterStatus] = useState(typeof safeFilters.status === 'string' ? safeFilters.status : 'all');
    const [startDate, setStartDate] = useState(typeof safeFilters.start_date === 'string' ? safeFilters.start_date : '');
    const [endDate, setEndDate] = useState(typeof safeFilters.end_date === 'string' ? safeFilters.end_date : '');

    // Workspace Active Period State
    const [workspaceDate, setWorkspaceDate] = useState(initialWorkspace?.date || todaySummary?.date || '');
    const [workspaceShift, setWorkspaceShift] = useState<'morning' | 'afternoon' | 'night' | 'daily'>(
        typeof initialWorkspace?.shift === 'string' ? (initialWorkspace.shift as any) : 'daily'
    );
    const [periodData, setPeriodData] = useState<PeriodCollectionsSummary>(initialWorkspace || {
        date: todaySummary?.date || '',
        shift: 'daily',
        cash_amount: 0,
        cash_count: 0,
        card_amount: 0,
        card_count: 0,
        bank_amount: 0,
        bank_count: 0,
        total_amount: 0,
        total_count: 0,
        transactions: [],
    });
    const [loadingPeriod, setLoadingPeriod] = useState(false);

    // Workspace Form Inputs
    const [openingFloat, setOpeningFloat] = useState(
        initialWorkspace.existing_reconciliation?.opening_cash_amount || ''
    );
    const [actualCash, setActualCash] = useState(
        initialWorkspace.existing_reconciliation?.actual_cash_amount || ''
    );
    const [actualCard, setActualCard] = useState(
        initialWorkspace.existing_reconciliation?.actual_card_amount || ''
    );
    const [actualBank, setActualBank] = useState(
        initialWorkspace.existing_reconciliation?.actual_bank_amount || ''
    );
    const [discrepancyReason, setDiscrepancyReason] = useState(
        initialWorkspace.existing_reconciliation?.discrepancy_reason || ''
    );
    const [notes, setNotes] = useState(initialWorkspace.existing_reconciliation?.notes || '');
    const [formError, setFormError] = useState<string | null>(null);
    const [formSuccess, setFormSuccess] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    // Confirmation Modal for sensitive submissions
    const [confirmModalOpen, setConfirmModalOpen] = useState(false);
    const [pendingAction, setPendingAction] = useState<'save_draft' | 'submit_review' | 'finalize'>('submit_review');

    const searchInputId = useId();
    const workspaceRef = useRef<HTMLDivElement>(null);
    const historyRef = useRef<HTMLDivElement>(null);

    // Fetch dynamic period collections when workspace date/shift changes
    useEffect(() => {
        if (workspaceDate === initialWorkspace.date && workspaceShift === initialWorkspace.shift) {
            return;
        }

        let isMounted = true;
        setLoadingPeriod(true);
        setFormError(null);

        fetch(`/finance/reconciliations/period-data?date=${workspaceDate}&shift=${workspaceShift}`, {
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            },
        })
            .then((res) => {
                if (!res.ok) throw new Error('Failed to load period data');
                return res.json();
            })
            .then((data: PeriodCollectionsSummary) => {
                if (!isMounted) return;
                setPeriodData(data);
                if (data.existing_reconciliation) {
                    setOpeningFloat(data.existing_reconciliation.opening_cash_amount || '');
                    setActualCash(data.existing_reconciliation.actual_cash_amount || '');
                    setActualCard(data.existing_reconciliation.actual_card_amount || '');
                    setActualBank(data.existing_reconciliation.actual_bank_amount || '');
                    setDiscrepancyReason(data.existing_reconciliation.discrepancy_reason || '');
                    setNotes(data.existing_reconciliation.notes || '');
                }
            })
            .catch(() => {
                if (isMounted) setFormError('Unable to load transactions for selected period.');
            })
            .finally(() => {
                if (isMounted) setLoadingPeriod(false);
            });

        return () => {
            isMounted = false;
        };
    }, [workspaceDate, workspaceShift, initialWorkspace.date, initialWorkspace.shift]);

    // Live Calculations
    const parsedOpening = parseFloat(openingFloat) || 0;
    const parsedActualCash = parseFloat(actualCash) || 0;
    const totalExpectedDrawerCash = parsedOpening + (periodData?.cash_amount || 0);
    const cashVariance = parsedActualCash - totalExpectedDrawerCash;
    const hasVariance = actualCash !== '' && Math.abs(cashVariance) > 0.009;

    function applyHistoryFilters() {
        router.get(
            '/finance/reconciliations',
            {
                search: search.trim() || undefined,
                shift: filterShift !== 'all' ? filterShift : undefined,
                status: filterStatus !== 'all' ? filterStatus : undefined,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
            },
            { preserveState: true, replace: true }
        );
    }

    function resetHistoryFilters() {
        setSearch('');
        setFilterShift('all');
        setFilterStatus('all');
        setStartDate('');
        setEndDate('');
        router.get('/finance/reconciliations', {}, { replace: true });
    }

    function handleInitiateAction(action: 'save_draft' | 'submit_review' | 'finalize') {
        setFormError(null);
        setFormSuccess(null);

        if (action !== 'save_draft') {
            if (!openingFloat || isNaN(parsedOpening) || parsedOpening < 0) {
                setFormError('Please enter a valid opening drawer cash float.');
                return;
            }

            if (!actualCash || isNaN(parsedActualCash) || parsedActualCash < 0) {
                setFormError('Please enter the physical cash count verified in the drawer.');
                return;
            }

            if (hasVariance && discrepancyReason.trim().length < 5) {
                setFormError('An explanation of at least 5 characters is required for any cash discrepancy.');
                return;
            }
        }

        setPendingAction(action);
        if (action === 'save_draft') {
            executeReconciliationSubmit('save_draft');
        } else {
            setConfirmModalOpen(true);
        }
    }

    function executeReconciliationSubmit(action: 'save_draft' | 'submit_review' | 'finalize') {
        setSubmitting(true);
        setConfirmModalOpen(false);

        router.post(
            '/finance/reconciliations',
            {
                reconciliation_date: workspaceDate,
                shift: workspaceShift,
                opening_cash_amount: parsedOpening,
                actual_cash_amount: parsedActualCash,
                actual_card_amount: parseFloat(actualCard) || 0,
                actual_bank_amount: parseFloat(actualBank) || 0,
                discrepancy_reason: discrepancyReason.trim() || undefined,
                notes: notes.trim() || undefined,
                action,
            },
            {
                onSuccess: () => {
                    setFormSuccess(
                        action === 'save_draft'
                            ? 'Reconciliation draft saved successfully.'
                            : 'Reconciliation submitted for review.'
                    );
                },
                onError: (errors) => {
                    setFormError(
                        errors.shift ||
                            errors.discrepancy_reason ||
                            errors.actual_cash_amount ||
                            errors.opening_cash_amount ||
                            'Failed to record cash reconciliation.'
                    );
                },
                onFinish: () => setSubmitting(false),
            }
        );
    }

    function resumeReconciliation(item: CashReconciliationItem) {
        setWorkspaceDate(item.reconciliation_date.slice(0, 10));
        setWorkspaceShift(item.shift);
        setOpeningFloat(item.opening_cash_amount);
        setActualCash(item.actual_cash_amount);
        setActualCard(item.actual_card_amount || '');
        setActualBank(item.actual_bank_amount || '');
        setDiscrepancyReason(item.discrepancy_reason || '');
        setNotes(item.notes || '');
        workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
    }

    return (
        <PageShell>
            <Head title="Cash Reconciliation - Grandview Hotel & Suites" />

            <div className="space-y-8">
                {/* 1. Page Heading with Primary Actions */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-5">
                    <div>
                        <Heading
                            title="Cash Reconciliation"
                            description="Reconcile daily hotel collections against recorded payments and investigate financial discrepancies."
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => historyRef.current?.scrollIntoView({ behavior: 'smooth' })}
                            className="border-border/80 text-foreground hover:bg-muted text-xs"
                        >
                            <History className="mr-1.5 size-3.5 text-muted-foreground" />
                            View Reconciliation History
                        </Button>

                        {can.export && (
                            <a
                                href="/finance/reconciliations/export/csv"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-muted transition-colors"
                            >
                                <Download className="size-3.5 text-muted-foreground" />
                                Export CSV
                            </a>
                        )}

                        {can.reconcile && (
                            <Button
                                size="sm"
                                onClick={() => workspaceRef.current?.scrollIntoView({ behavior: 'smooth' })}
                                className="bg-[#7D1838] hover:bg-[#6b122d] text-white shadow-xs font-semibold text-xs"
                            >
                                <Plus className="mr-1.5 size-4" />
                                Start Reconciliation
                            </Button>
                        )}
                    </div>
                </div>

                {/* 2. Summary Metrics Cards (PHP formatted, real DB data) */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {/* Expected Cash */}
                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Expected Cash
                            </span>
                            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
                                <DollarSign className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-bold font-mono text-foreground">
                            {formatCurrency(metrics.expected_cash)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            Today's recorded cash collections
                        </p>
                    </div>

                    {/* Actual Cash Counted */}
                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Actual Cash Counted
                            </span>
                            <div className="rounded-lg bg-[#7D1838]/10 p-2 text-[#7D1838] dark:text-[#C8A96B]">
                                <Wallet className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-bold font-mono text-foreground">
                            {formatCurrency(metrics.actual_cash_counted)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            Total physically counted in drawers
                        </p>
                    </div>

                    {/* Cash Variance */}
                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Cash Variance
                            </span>
                            <div
                                className={cn(
                                    'rounded-lg p-2',
                                    metrics.cash_variance === 0
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                        : metrics.cash_variance > 0
                                        ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                )}
                            >
                                {metrics.cash_variance >= 0 ? (
                                    <ArrowUpRight className="size-4" />
                                ) : (
                                    <ArrowDownRight className="size-4" />
                                )}
                            </div>
                        </div>
                        <p
                            className={cn(
                                'mt-2 text-2xl font-bold font-mono',
                                metrics.cash_variance === 0
                                    ? 'text-foreground'
                                    : metrics.cash_variance > 0
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-rose-600 dark:text-rose-400'
                            )}
                        >
                            {metrics.cash_variance > 0 ? '+' : ''}
                            {formatCurrency(metrics.cash_variance)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            {metrics.cash_variance === 0
                                ? 'Balanced across sessions'
                                : metrics.cash_variance > 0
                                ? 'Cumulative drawer overage'
                                : 'Cumulative drawer shortage'}
                        </p>
                    </div>

                    {/* Pending Reconciliations */}
                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Pending Reconciliations
                            </span>
                            <div className="rounded-lg bg-amber-500/10 p-2 text-amber-600 dark:text-amber-400">
                                <Clock className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-bold text-foreground">
                            {metrics.pending_reconciliations}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            Draft or awaiting supervisor sign-off
                        </p>
                    </div>

                    {/* Completed Reconciliations */}
                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Completed Reconciliations
                            </span>
                            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="size-4" />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-bold text-foreground">
                            {metrics.completed_reconciliations}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            Balanced &amp; officially approved
                        </p>
                    </div>
                </div>

                {/* 3. Reconciliation Workspace */}
                <div
                    ref={workspaceRef}
                    className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-6 scroll-mt-6"
                >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="flex size-7 items-center justify-center rounded-lg bg-[#7D1838] text-white font-serif font-bold text-xs">
                                    RW
                                </span>
                                <h3 className="font-serif text-lg font-semibold text-foreground">
                                    Reconciliation Workspace
                                </h3>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Select business date and shift to reconcile drawer counts against recorded ledger transactions.
                            </p>
                        </div>

                        {/* Date and Shift Selectors */}
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-1.5">
                                <Label htmlFor="ws_date" className="text-xs text-muted-foreground whitespace-nowrap">
                                    Business Date:
                                </Label>
                                <Input
                                    id="ws_date"
                                    type="date"
                                    value={workspaceDate}
                                    onChange={(e) => setWorkspaceDate(e.target.value)}
                                    className="text-xs h-8 w-36 border-input bg-background"
                                />
                            </div>

                            <div className="flex items-center gap-1.5">
                                <Label htmlFor="ws_shift" className="text-xs text-muted-foreground whitespace-nowrap">
                                    Shift:
                                </Label>
                                <select
                                    id="ws_shift"
                                    value={workspaceShift}
                                    onChange={(e) => setWorkspaceShift(e.target.value as any)}
                                    className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                                >
                                    <option value="daily">Full Day (Daily)</option>
                                    <option value="morning">Morning Shift (06:00 - 14:00)</option>
                                    <option value="afternoon">Afternoon Shift (14:00 - 22:00)</option>
                                    <option value="night">Night Shift (22:00 - 06:00)</option>
                                </select>
                            </div>

                            {loadingPeriod && (
                                <Loader2 className="size-4 animate-spin text-[#7D1838] dark:text-[#C8A96B]" />
                            )}
                        </div>
                    </div>

                    {/* Resumed Draft Indicator Banner */}
                    {periodData.existing_reconciliation && (
                        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 text-indigo-950 dark:text-indigo-200">
                                <Clock className="size-4 text-indigo-600 dark:text-indigo-400" />
                                <span>
                                    Reconciliation record <strong>#{periodData.existing_reconciliation.reference_number}</strong>{' '}
                                    already initiated for this shift (Status:{' '}
                                    <strong className="capitalize">{periodData.existing_reconciliation.status}</strong>).
                                </span>
                            </div>
                            <Badge variant="outline" className="text-[10px] uppercase font-semibold">
                                {periodData.existing_reconciliation.status}
                            </Badge>
                        </div>
                    )}

                    {/* Expected Collections Breakdown by Method */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Recorded Collections for {formatDate(workspaceDate)} ({workspaceShift.toUpperCase()})
                            </span>
                            <span className="text-xs text-muted-foreground">
                                Total: <strong className="font-mono text-foreground">{formatCurrency(periodData.total_amount)}</strong> ({periodData.total_count} transactions)
                            </span>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            {/* Cash Collections */}
                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-1">
                                <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300">
                                    <span className="text-xs font-semibold flex items-center gap-1.5">
                                        <Wallet className="size-3.5" />
                                        Cash Collections
                                    </span>
                                    <span className="text-[11px] font-mono">{periodData.cash_count} txns</span>
                                </div>
                                <p className="text-xl font-bold font-mono text-emerald-950 dark:text-emerald-200">
                                    {formatCurrency(periodData.cash_amount)}
                                </p>
                                <p className="text-[10px] text-muted-foreground">Physically expected in drawer</p>
                            </div>

                            {/* Credit/Debit Cards */}
                            <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3.5 space-y-1">
                                <div className="flex items-center justify-between text-blue-800 dark:text-blue-300">
                                    <span className="text-xs font-semibold flex items-center gap-1.5">
                                        <CreditCard className="size-3.5" />
                                        Credit / Debit Card
                                    </span>
                                    <span className="text-[11px] font-mono">{periodData.card_count} txns</span>
                                </div>
                                <p className="text-xl font-bold font-mono text-blue-950 dark:text-blue-200">
                                    {formatCurrency(periodData.card_amount)}
                                </p>
                                <p className="text-[10px] text-muted-foreground">POS batch terminal settlements</p>
                            </div>

                            {/* Bank & Electronic */}
                            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-1">
                                <div className="flex items-center justify-between text-amber-800 dark:text-amber-300">
                                    <span className="text-xs font-semibold flex items-center gap-1.5">
                                        <Landmark className="size-3.5" />
                                        Bank Transfer / GCash
                                    </span>
                                    <span className="text-[11px] font-mono">{periodData.bank_count} txns</span>
                                </div>
                                <p className="text-xl font-bold font-mono text-amber-950 dark:text-amber-200">
                                    {formatCurrency(periodData.bank_amount)}
                                </p>
                                <p className="text-[10px] text-muted-foreground">Electronic wire and digital receipts</p>
                            </div>
                        </div>
                    </div>

                    {/* Interactive Count Entry & Live Balancing Workspace */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 pt-2">
                        {/* Left: Input Drawer Counts */}
                        <div className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-4">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                                <Wallet className="size-3.5 text-[#7D1838] dark:text-[#C8A96B]" />
                                Drawer Count &amp; Settlement Inputs
                            </h4>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <Label htmlFor="opening_float" className="text-xs">
                                        Opening Cash Drawer Float (₱) <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="opening_float"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        placeholder="0.00"
                                        value={openingFloat}
                                        onChange={(e) => setOpeningFloat(e.target.value)}
                                        className="text-xs font-mono bg-background"
                                    />
                                    <p className="text-[10px] text-muted-foreground">Cash float in drawer at start of shift</p>
                                </div>

                                <div className="space-y-1">
                                    <Label htmlFor="actual_cash" className="text-xs font-bold text-[#7D1838] dark:text-[#C8A96B]">
                                        Actual Cash Counted (₱) <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="actual_cash"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        placeholder="0.00"
                                        value={actualCash}
                                        onChange={(e) => setActualCash(e.target.value)}
                                        className="text-xs font-mono font-bold bg-background border-[#7D1838]/40 dark:border-[#C8A96B]/40"
                                    />
                                    <p className="text-[10px] text-muted-foreground">Physical counted notes &amp; coins</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1 border-t border-border/40">
                                <div className="space-y-1">
                                    <Label htmlFor="actual_card" className="text-xs text-muted-foreground">
                                        Actual Card POS Settlement (₱)
                                    </Label>
                                    <Input
                                        id="actual_card"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        placeholder="0.00"
                                        value={actualCard}
                                        onChange={(e) => setActualCard(e.target.value)}
                                        className="text-xs font-mono bg-background"
                                    />
                                    <p className="text-[10px] text-muted-foreground">Terminal settlement batch total</p>
                                </div>

                                <div className="space-y-1">
                                    <Label htmlFor="actual_bank" className="text-xs text-muted-foreground">
                                        Actual Bank / GCash Settled (₱)
                                    </Label>
                                    <Input
                                        id="actual_bank"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        placeholder="0.00"
                                        value={actualBank}
                                        onChange={(e) => setActualBank(e.target.value)}
                                        className="text-xs font-mono bg-background"
                                    />
                                    <p className="text-[10px] text-muted-foreground">Verified bank statement credit</p>
                                </div>
                            </div>
                        </div>

                        {/* Right: Live Server Calculation & Variance Preview */}
                        <div className="space-y-4 rounded-xl border border-border/80 bg-muted/30 p-4 flex flex-col justify-between">
                            <div className="space-y-3">
                                <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                    Automatic Reconciliation Totals
                                </h4>

                                <div className="space-y-2 text-xs">
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Opening Cash Float:</span>
                                        <span className="font-mono text-foreground">{formatCurrency(parsedOpening)}</span>
                                    </div>
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Recorded Cash Sales:</span>
                                        <span className="font-mono text-foreground font-semibold">
                                            {formatCurrency(periodData.cash_amount)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-t border-border/60 pt-1.5 font-semibold text-foreground">
                                        <span>Total Expected Drawer Cash:</span>
                                        <span className="font-mono">{formatCurrency(totalExpectedDrawerCash)}</span>
                                    </div>
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Actual Physical Count:</span>
                                        <span className="font-mono font-bold text-foreground">
                                            {actualCash !== '' ? formatCurrency(parsedActualCash) : '—'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between border-t border-border/80 pt-2 font-bold text-sm">
                                        <span className="text-foreground">Calculated Cash Variance:</span>
                                        <span
                                            className={cn(
                                                'font-mono px-2 py-0.5 rounded text-xs',
                                                actualCash === ''
                                                    ? 'text-muted-foreground'
                                                    : Math.abs(cashVariance) <= 0.009
                                                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                                    : cashVariance > 0
                                                    ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                                                    : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                            )}
                                        >
                                            {actualCash === ''
                                                ? 'Enter count above'
                                                : `${cashVariance > 0 ? '+' : ''}${formatCurrency(cashVariance)} ${
                                                      Math.abs(cashVariance) <= 0.009
                                                          ? '(Balanced)'
                                                          : cashVariance > 0
                                                          ? '(Overage)'
                                                          : '(Shortage)'
                                                  }`}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Discrepancy explanation field */}
                            {hasVariance && (
                                <div className="space-y-1.5 p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-500/10 text-xs">
                                    <Label
                                        htmlFor="reason"
                                        className="text-amber-900 dark:text-amber-200 font-semibold flex items-center gap-1 text-xs"
                                    >
                                        <ShieldAlert className="size-3.5 text-amber-600" />
                                        Discrepancy Explanation <span className="text-rose-500">*</span>
                                    </Label>
                                    <Textarea
                                        id="reason"
                                        rows={2}
                                        placeholder="Explain the reason for cash overage or shortage (minimum 5 characters)..."
                                        value={discrepancyReason}
                                        onChange={(e) => setDiscrepancyReason(e.target.value)}
                                        className="text-xs bg-background border-amber-300 dark:border-amber-800"
                                    />
                                </div>
                            )}

                            <div className="space-y-1 text-xs">
                                <Label htmlFor="notes" className="text-xs text-muted-foreground">
                                    Shift Notes &amp; Handover Comments
                                </Label>
                                <Input
                                    id="notes"
                                    placeholder="Optional notes for shift handover..."
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="text-xs bg-background"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Recorded Transactions for Period */}
                    <div className="space-y-3 pt-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Period Transaction Details ({periodData.transactions.length})
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                                Verified unreversed ledger payments
                            </span>
                        </div>

                        <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
                            <div className="max-h-56 overflow-y-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-muted/40 border-b border-border/60 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider sticky top-0 bg-background/95 backdrop-blur-xs">
                                        <tr>
                                            <th className="px-3.5 py-2">Payment #</th>
                                            <th className="px-3.5 py-2">Guest &amp; Room</th>
                                            <th className="px-3.5 py-2">Reservation #</th>
                                            <th className="px-3.5 py-2">Method</th>
                                            <th className="px-3.5 py-2 text-right">Amount</th>
                                            <th className="px-3.5 py-2">Cashier</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/40">
                                        {periodData.transactions.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="py-6 text-center text-xs text-muted-foreground">
                                                    No recorded payments found for {formatDate(workspaceDate)} ({workspaceShift} shift).
                                                </td>
                                            </tr>
                                        ) : (
                                            periodData.transactions.map((t) => (
                                                <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-3.5 py-2 font-mono text-foreground font-medium">
                                                        {t.payment_number}
                                                    </td>
                                                    <td className="px-3.5 py-2 text-foreground">
                                                        {t.guest_name}
                                                        {t.room_number !== '—' && (
                                                            <span className="text-muted-foreground ml-1 font-mono">
                                                                (Rm {t.room_number})
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-3.5 py-2 font-mono text-muted-foreground">
                                                        {t.reservation_number}
                                                    </td>
                                                    <td className="px-3.5 py-2">
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-foreground">
                                                            {t.payment_method_label}
                                                        </span>
                                                    </td>
                                                    <td className="px-3.5 py-2 text-right font-mono font-bold text-foreground">
                                                        {formatCurrency(t.amount)}
                                                    </td>
                                                    <td className="px-3.5 py-2 text-muted-foreground">
                                                        {t.recorded_by}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Error / Success Feedback */}
                    {formError && (
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{formError}</span>
                        </div>
                    )}
                    {formSuccess && (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                            <CheckCircle2 className="size-4 shrink-0" />
                            <span>{formSuccess}</span>
                        </div>
                    )}

                    {/* Workspace Actions Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={submitting}
                            onClick={() => {
                                setOpeningFloat('');
                                setActualCash('');
                                setActualCard('');
                                setActualBank('');
                                setDiscrepancyReason('');
                                setNotes('');
                                setFormError(null);
                            }}
                            className="text-xs text-muted-foreground hover:text-foreground"
                        >
                            Reset Inputs
                        </Button>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={submitting}
                                onClick={() => handleInitiateAction('save_draft')}
                                className="text-xs border-border/80 text-foreground hover:bg-muted"
                            >
                                {submitting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                Save Draft
                            </Button>

                            <Button
                                type="button"
                                size="sm"
                                disabled={submitting}
                                onClick={() => handleInitiateAction('submit_review')}
                                className="bg-[#7D1838] hover:bg-[#6b122d] text-white text-xs font-semibold shadow-xs"
                            >
                                {submitting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                Submit for Review
                            </Button>

                            {can.approve && !hasVariance && (
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={submitting}
                                    onClick={() => handleInitiateAction('finalize')}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                >
                                    Finalize &amp; Balance
                                </Button>
                            )}
                        </div>
                    </div>
                </div>

                {/* 4. Reconciliation History Register */}
                <div
                    ref={historyRef}
                    className="rounded-2xl border border-border/80 bg-card shadow-sm overflow-hidden scroll-mt-6 space-y-4 p-6"
                >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                        <div>
                            <h3 className="font-serif text-lg font-semibold text-foreground">
                                Reconciliation History Register
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                Complete ledger of finalized drawer reconciliations, supervisor reviews, and variance audit trails.
                            </p>
                        </div>

                        <span className="text-xs text-muted-foreground">
                            Showing <strong className="text-foreground">{reconciliations.total}</strong> record
                            {reconciliations.total === 1 ? '' : 's'}
                        </span>
                    </div>

                    {/* Filter Toolbar */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
                        <div className="md:col-span-2 relative">
                            <Label htmlFor={searchInputId} className="sr-only">Search</Label>
                            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                            <Input
                                id={searchInputId}
                                placeholder="Search by reference, staff, or notes..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyHistoryFilters()}
                                className="pl-9 text-xs border-input bg-background"
                            />
                        </div>

                        <div>
                            <select
                                value={filterShift}
                                onChange={(e) => setFilterShift(e.target.value)}
                                className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                            >
                                <option value="all">All Shifts</option>
                                <option value="morning">Morning Shift</option>
                                <option value="afternoon">Afternoon Shift</option>
                                <option value="night">Night Shift</option>
                                <option value="daily">Full Day (Daily)</option>
                            </select>
                        </div>

                        <div>
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value)}
                                className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                            >
                                <option value="all">All Statuses</option>
                                <option value="draft">Draft</option>
                                <option value="pending_review">Pending Review</option>
                                <option value="reconciled">Reconciled</option>
                                <option value="discrepancy">Discrepancy</option>
                                <option value="reviewed">Reviewed</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={resetHistoryFilters}
                                className="text-xs border-border/80 text-muted-foreground hover:text-foreground flex-1"
                            >
                                <RefreshCw className="mr-1 size-3" />
                                Reset
                            </Button>
                            <Button
                                size="sm"
                                onClick={applyHistoryFilters}
                                className="text-xs bg-[#0F1C2E] hover:bg-[#1E334F] text-white flex-1 font-semibold"
                            >
                                <Filter className="mr-1 size-3" />
                                Filter
                            </Button>
                        </div>
                    </div>

                    {/* Table */}
                    <div className="rounded-xl border border-border/80 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-muted/50 border-b border-border/80 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3">Reference</th>
                                        <th className="px-4 py-3">Date &amp; Shift</th>
                                        <th className="px-4 py-3 text-right">Expected Cash</th>
                                        <th className="px-4 py-3 text-right">Actual Count</th>
                                        <th className="px-4 py-3 text-right">Variance</th>
                                        <th className="px-4 py-3">Prepared By</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {reconciliations.data.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="py-12 text-center">
                                                <Wallet className="mx-auto size-9 text-muted-foreground/40 mb-2" />
                                                <p className="text-sm font-semibold text-foreground">
                                                    No cash reconciliations found
                                                </p>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    Select a business date above to prepare and balance your drawer count.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        reconciliations.data.map((item) => {
                                            const varianceNum = parseFloat(item.difference_amount);
                                            return (
                                                <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-4 py-3 font-mono font-bold text-foreground">
                                                        <Link
                                                            href={`/finance/reconciliations/${item.id}`}
                                                            className="hover:underline text-[#7D1838] dark:text-[#C8A96B]"
                                                        >
                                                            {item.reference_number || `CR-${item.id}`}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-3 font-medium text-foreground">
                                                        <div>{formatDate(item.reconciliation_date)}</div>
                                                        <span className="text-[10px] text-muted-foreground capitalize font-normal">
                                                            {item.shift} Shift
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                                                        {formatCurrency(item.expected_cash_amount)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono font-bold text-foreground">
                                                        {formatCurrency(item.actual_cash_amount)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono font-bold">
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px]',
                                                                varianceNum === 0
                                                                    ? 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/40'
                                                                    : varianceNum > 0
                                                                    ? 'text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-950/40'
                                                                    : 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/40'
                                                            )}
                                                        >
                                                            {varianceNum > 0 && <ArrowUpRight className="size-3" />}
                                                            {varianceNum < 0 && <ArrowDownRight className="size-3" />}
                                                            {varianceNum > 0 ? '+' : ''}
                                                            {formatCurrency(varianceNum)}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-foreground">
                                                        <div>{item.recorded_by?.name || 'Staff'}</div>
                                                        <span className="text-[10px] text-muted-foreground">
                                                            {item.submitted_at
                                                                ? new Date(item.submitted_at).toLocaleDateString()
                                                                : 'Draft'}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <span
                                                            className={cn(
                                                                'inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border',
                                                                item.status === 'reconciled' || item.status === 'balanced'
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                                                    : item.status === 'pending_review' || item.status === 'reviewed'
                                                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800'
                                                                    : item.status === 'draft'
                                                                    ? 'bg-muted text-muted-foreground border-border'
                                                                    : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                                                            )}
                                                        >
                                                            {item.status.replace('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            {item.status === 'draft' && can.reconcile && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => resumeReconciliation(item)}
                                                                    className="h-7 text-xs text-[#7D1838] dark:text-[#C8A96B] hover:underline"
                                                                >
                                                                    <Pencil className="mr-1 size-3" />
                                                                    Resume
                                                                </Button>
                                                            )}
                                                            <Link
                                                                href={`/finance/reconciliations/${item.id}`}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7D1838] dark:text-[#C8A96B] hover:underline"
                                                            >
                                                                <Eye className="size-3.5" />
                                                                Details
                                                            </Link>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {reconciliations.last_page > 1 && (
                            <div className="flex items-center justify-between border-t border-border/80 px-4 py-3 bg-muted/20">
                                <span className="text-xs text-muted-foreground">
                                    Page {reconciliations.current_page} of {reconciliations.last_page}
                                </span>
                                <div className="flex gap-1">
                                    {reconciliations.links.map((link, idx) => (
                                        <Link
                                            key={idx}
                                            href={link.url || '#'}
                                            preserveState
                                            className={cn(
                                                'px-2.5 py-1 text-xs rounded border transition-colors',
                                                link.active
                                                    ? 'bg-[#7D1838] text-white border-[#7D1838]'
                                                    : link.url
                                                    ? 'border-border/80 text-foreground hover:bg-muted'
                                                    : 'border-transparent text-muted-foreground pointer-events-none'
                                            )}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Confirmation Dialog for Submission */}
            <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg text-[#7D1838] dark:text-[#C8A96B] flex items-center gap-2">
                            <ShieldCheck className="size-5" />
                            Confirm Reconciliation Submission
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Verify the financial summary before submitting this drawer reconciliation.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 pt-2 text-xs">
                        <div className="rounded-lg bg-muted/40 p-3 space-y-1.5">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Business Date &amp; Shift:</span>
                                <span className="font-medium text-foreground">
                                    {formatDate(workspaceDate)} ({workspaceShift.toUpperCase()})
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Opening Drawer Float:</span>
                                <span className="font-mono text-foreground">{formatCurrency(parsedOpening)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Recorded Cash Collections:</span>
                                <span className="font-mono text-foreground font-semibold">
                                    {formatCurrency(periodData.cash_amount)}
                                </span>
                            </div>
                            <div className="flex justify-between border-t border-border/60 pt-1">
                                <span className="text-muted-foreground">Expected Drawer Total:</span>
                                <span className="font-mono font-medium text-foreground">
                                    {formatCurrency(totalExpectedDrawerCash)}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Physical Cash Count:</span>
                                <span className="font-mono font-bold text-foreground">
                                    {formatCurrency(parsedActualCash)}
                                </span>
                            </div>
                            <div className="flex justify-between border-t border-border/60 pt-1 font-bold">
                                <span>Calculated Variance:</span>
                                <span
                                    className={cn(
                                        'font-mono',
                                        Math.abs(cashVariance) <= 0.009
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : cashVariance > 0
                                            ? 'text-blue-600 dark:text-blue-400'
                                            : 'text-rose-600 dark:text-rose-400'
                                    )}
                                >
                                    {cashVariance > 0 ? '+' : ''}{formatCurrency(cashVariance)}
                                </span>
                            </div>
                        </div>

                        {hasVariance && (
                            <p className="text-[11px] text-amber-700 dark:text-amber-300">
                                This session contains a discrepancy and will require supervisor review before final balancing.
                            </p>
                        )}
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmModalOpen(false)}
                            disabled={submitting}
                            className="text-xs"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            disabled={submitting}
                            onClick={() => executeReconciliationSubmit(pendingAction)}
                            className="bg-[#7D1838] hover:bg-[#6b122d] text-white text-xs font-semibold"
                        >
                            {submitting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                            Confirm &amp; Submit
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </PageShell>
    );
}

CashReconciliationIndex.layout = {
    breadcrumbs: [
        { title: 'Finance', href: '/payments' },
        { title: 'Cash Reconciliation', href: '/finance/reconciliations' },
    ],
};
