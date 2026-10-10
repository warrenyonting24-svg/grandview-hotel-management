import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowDownRight,
    ArrowLeft,
    ArrowUpRight,
    CheckCircle2,
    Clock,
    CreditCard,
    DollarSign,
    Download,
    FileText,
    History,
    Landmark,
    Loader2,
    ShieldAlert,
    ShieldCheck,
    User,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { CashReconciliationItem } from '@/types';

type CashPaymentItem = {
    id: number;
    payment_number: string;
    amount: string;
    payment_method: string;
    payment_method_label: string;
    payment_date: string | null;
    reservation_number: string;
    guest_name: string;
    room_number: string;
    recorded_by: string;
};

type AuditTrailItem = {
    id: number;
    action: string;
    description: string | null;
    created_at: string | null;
    user: string;
};

type Props = {
    reconciliation: CashReconciliationItem;
    cashPayments: CashPaymentItem[];
    auditLogs: AuditTrailItem[];
    can: {
        review: boolean;
        approve: boolean;
        export: boolean;
        viewPayments: boolean;
    };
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

export default function CashReconciliationShow({
    reconciliation,
    cashPayments,
    auditLogs,
    can,
}: Props) {
    const [reviewModalOpen, setReviewModalOpen] = useState(false);
    const [approveModalOpen, setApproveModalOpen] = useState(false);
    const [reviewNotes, setReviewNotes] = useState('');
    const [processing, setProcessing] = useState(false);

    const varianceNum = parseFloat(reconciliation.difference_amount);
    const openingNum = parseFloat(reconciliation.opening_cash_amount);
    const expectedNum = parseFloat(reconciliation.expected_cash_amount);
    const actualNum = parseFloat(reconciliation.actual_cash_amount);
    const expectedCardNum = parseFloat(reconciliation.expected_card_amount ?? '0');
    const actualCardNum = parseFloat(reconciliation.actual_card_amount ?? '0');
    const expectedBankNum = parseFloat(reconciliation.expected_bank_amount ?? '0');
    const actualBankNum = parseFloat(reconciliation.actual_bank_amount ?? '0');

    function handleReviewSubmit(e: React.FormEvent) {
        e.preventDefault();
        setProcessing(true);

        router.post(
            `/finance/reconciliations/${reconciliation.id}/review`,
            { notes: reviewNotes.trim() || undefined },
            {
                onSuccess: () => {
                    setReviewModalOpen(false);
                    setReviewNotes('');
                },
                onFinish: () => setProcessing(false),
            }
        );
    }

    function handleApproveSubmit(e: React.FormEvent) {
        e.preventDefault();
        setProcessing(true);

        router.post(
            `/finance/reconciliations/${reconciliation.id}/approve`,
            {},
            {
                onSuccess: () => {
                    setApproveModalOpen(false);
                },
                onFinish: () => setProcessing(false),
            }
        );
    }

    return (
        <PageShell>
            <Head title={`Reconciliation ${reconciliation.reference_number} - Grandview Hotel`} />

            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <Link
                            href="/finance/reconciliations"
                            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-2"
                        >
                            <ArrowLeft className="size-3.5" />
                            Back to Reconciliations History
                        </Link>
                        <Heading
                            title={`Reconciliation ${reconciliation.reference_number}`}
                            description={`${reconciliation.shift.toUpperCase()} shift closing register for ${formatDate(reconciliation.reconciliation_date)}`}
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {can.export && (
                            <a
                                href="/finance/reconciliations/export/csv"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-muted transition-colors"
                            >
                                <Download className="size-3.5 text-muted-foreground" />
                                Export CSV
                            </a>
                        )}

                        {can.review && reconciliation.status !== 'reconciled' && reconciliation.status !== 'reviewed' && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setReviewModalOpen(true)}
                                className="text-xs border-[#C8A96B]/50 hover:bg-[#C8A96B]/10 text-foreground"
                            >
                                <ShieldCheck className="mr-1.5 size-3.5 text-[#C8A96B]" />
                                Sign Off Discrepancy
                            </Button>
                        )}

                        {can.approve && reconciliation.status !== 'reconciled' && (
                            <Button
                                size="sm"
                                onClick={() => setApproveModalOpen(true)}
                                className="bg-[#7D1838] hover:bg-[#6b122d] text-white text-xs font-semibold"
                            >
                                <CheckCircle2 className="mr-1.5 size-3.5" />
                                Approve Reconciliation
                            </Button>
                        )}
                    </div>
                </div>

                {/* Banner Status */}
                <div
                    className={cn(
                        'flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border shadow-xs',
                        reconciliation.status === 'reconciled' || reconciliation.status === 'balanced'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-200'
                            : reconciliation.status === 'discrepancy' || reconciliation.status === 'shortage' || reconciliation.status === 'overage'
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-950 dark:text-amber-200'
                            : 'bg-card border-border/80 text-foreground'
                    )}
                >
                    <div className="flex items-center gap-3">
                        <div
                            className={cn(
                                'rounded-full p-2',
                                reconciliation.status === 'reconciled' || reconciliation.status === 'balanced'
                                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                    : reconciliation.status === 'discrepancy' || reconciliation.status === 'shortage'
                                    ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                                    : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
                            )}
                        >
                            {reconciliation.status === 'reconciled' || reconciliation.status === 'balanced' ? (
                                <CheckCircle2 className="size-5" />
                            ) : (
                                <AlertCircle className="size-5" />
                            )}
                        </div>
                        <div>
                            <h4 className="text-sm font-semibold capitalize">
                                Status: {reconciliation.status.replace('_', ' ')}
                            </h4>
                            <p className="text-xs text-muted-foreground">
                                Prepared by {reconciliation.recorded_by?.name || 'Staff'}{' '}
                                {reconciliation.submitted_at ? `on ${new Date(reconciliation.submitted_at).toLocaleDateString()}` : ''}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-auto font-mono text-sm">
                        <span className="text-xs text-muted-foreground font-sans">Cash Variance:</span>
                        <span
                            className={cn(
                                'font-bold px-2.5 py-1 rounded-md text-xs',
                                varianceNum === 0
                                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                    : varianceNum > 0
                                    ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                                    : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                            )}
                        >
                            {varianceNum > 0 ? '+' : ''}{formatCurrency(varianceNum)}{' '}
                            {varianceNum === 0 ? '(Balanced)' : varianceNum > 0 ? '(Overage)' : '(Shortage)'}
                        </span>
                    </div>
                </div>

                {/* 3-Column Financial Breakdown */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {/* Physical Cash Drawer Card */}
                    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
                        <div className="flex items-center justify-between border-b border-border/60 pb-3">
                            <div className="flex items-center gap-2">
                                <Wallet className="size-4 text-[#7D1838] dark:text-[#C8A96B]" />
                                <h3 className="font-serif text-sm font-semibold text-foreground">Physical Cash Drawer</h3>
                            </div>
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Drawer Count</span>
                        </div>

                        <div className="space-y-2.5 text-xs">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Opening Drawer Float:</span>
                                <span className="font-mono font-medium text-foreground">{formatCurrency(openingNum)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Expected Cash Sales:</span>
                                <span className="font-mono font-medium text-foreground">{formatCurrency(expectedNum)}</span>
                            </div>
                            <div className="flex justify-between border-t border-border/60 pt-2 font-semibold">
                                <span className="text-foreground">Total Expected Drawer Cash:</span>
                                <span className="font-mono text-foreground">{formatCurrency(openingNum + expectedNum)}</span>
                            </div>
                            <div className="flex justify-between border-t border-border/60 pt-2 font-bold">
                                <span className="text-[#7D1838] dark:text-[#C8A96B]">Actual Cash Counted:</span>
                                <span className="font-mono text-foreground text-sm">{formatCurrency(actualNum)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Card Settlements */}
                    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
                        <div className="flex items-center justify-between border-b border-border/60 pb-3">
                            <div className="flex items-center gap-2">
                                <CreditCard className="size-4 text-blue-600 dark:text-blue-400" />
                                <h3 className="font-serif text-sm font-semibold text-foreground">Card Settlements</h3>
                            </div>
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">POS Slips</span>
                        </div>

                        <div className="space-y-2.5 text-xs">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Expected Card Collections:</span>
                                <span className="font-mono font-medium text-foreground">{formatCurrency(expectedCardNum)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Actual Card Settled:</span>
                                <span className="font-mono font-medium text-foreground">{formatCurrency(actualCardNum)}</span>
                            </div>
                            <div className="flex justify-between border-t border-border/60 pt-2 font-semibold">
                                <span className="text-muted-foreground">Card Settlement Variance:</span>
                                <span className="font-mono text-foreground">{formatCurrency(actualCardNum - expectedCardNum)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Bank & Electronic */}
                    <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
                        <div className="flex items-center justify-between border-b border-border/60 pb-3">
                            <div className="flex items-center gap-2">
                                <Landmark className="size-4 text-emerald-600 dark:text-emerald-400" />
                                <h3 className="font-serif text-sm font-semibold text-foreground">Bank &amp; E-Wallet</h3>
                            </div>
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Bank Wires / GCash</span>
                        </div>

                        <div className="space-y-2.5 text-xs">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Expected Bank / GCash:</span>
                                <span className="font-mono font-medium text-foreground">{formatCurrency(expectedBankNum)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Actual Bank Settled:</span>
                                <span className="font-mono font-medium text-foreground">{formatCurrency(actualBankNum)}</span>
                            </div>
                            <div className="flex justify-between border-t border-border/60 pt-2 font-semibold">
                                <span className="text-muted-foreground">Bank Variance:</span>
                                <span className="font-mono text-foreground">{formatCurrency(actualBankNum - expectedBankNum)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Discrepancy & Notes Section */}
                {(reconciliation.discrepancy_reason || reconciliation.notes) && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {reconciliation.discrepancy_reason && (
                            <div className="rounded-xl border border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-2">
                                <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                                    <ShieldAlert className="size-4" />
                                    Discrepancy Explanation
                                </div>
                                <p className="text-xs text-foreground whitespace-pre-line">
                                    {reconciliation.discrepancy_reason}
                                </p>
                            </div>
                        )}

                        {reconciliation.notes && (
                            <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2">
                                <div className="text-xs font-semibold text-muted-foreground">
                                    Shift Notes &amp; Handover Comments
                                </div>
                                <p className="text-xs text-foreground whitespace-pre-line">
                                    {reconciliation.notes}
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* Linked Transactions Table */}
                <div className="rounded-xl border border-border/80 bg-card shadow-xs overflow-hidden">
                    <div className="border-b border-border/80 px-4 py-3 bg-muted/40 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <FileText className="size-4 text-muted-foreground" />
                            <h3 className="font-serif text-sm font-semibold text-foreground">
                                Linked Transactions ({cashPayments.length})
                            </h3>
                        </div>
                        <span className="text-xs text-muted-foreground">
                            Transactions reconciled in this shift
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-muted/30 border-b border-border/60 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                <tr>
                                    <th className="px-4 py-2.5">Payment #</th>
                                    <th className="px-4 py-2.5">Guest &amp; Room</th>
                                    <th className="px-4 py-2.5">Reservation #</th>
                                    <th className="px-4 py-2.5">Method</th>
                                    <th className="px-4 py-2.5 text-right">Amount</th>
                                    <th className="px-4 py-2.5">Cashier</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40">
                                {cashPayments.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-8 text-center text-xs text-muted-foreground">
                                            No payment transactions were attached to this reconciliation.
                                        </td>
                                    </tr>
                                ) : (
                                    cashPayments.map((p) => (
                                        <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                                            <td className="px-4 py-2.5 font-mono text-foreground font-medium">
                                                {can.viewPayments ? (
                                                    <Link
                                                        href={`/payments/${p.id}`}
                                                        className="hover:underline text-[#7D1838] dark:text-[#C8A96B]"
                                                    >
                                                        {p.payment_number}
                                                    </Link>
                                                ) : (
                                                    p.payment_number
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 text-foreground">
                                                {p.guest_name}
                                                {p.room_number !== '—' && (
                                                    <span className="text-muted-foreground ml-1.5 font-mono">
                                                        (Rm {p.room_number})
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 font-mono text-muted-foreground">
                                                {p.reservation_number}
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-muted text-foreground">
                                                    {p.payment_method_label}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 text-right font-mono font-bold text-foreground">
                                                {formatCurrency(p.amount)}
                                            </td>
                                            <td className="px-4 py-2.5 text-muted-foreground">
                                                {p.recorded_by}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Audit Trail Timeline */}
                <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-border/60 pb-3">
                        <History className="size-4 text-muted-foreground" />
                        <h3 className="font-serif text-sm font-semibold text-foreground">Financial Audit Trail</h3>
                    </div>

                    <div className="space-y-3">
                        {auditLogs.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">No audit records logged for this session.</p>
                        ) : (
                            auditLogs.map((log) => (
                                <div key={log.id} className="flex items-start gap-3 text-xs border-b border-border/40 pb-2.5 last:border-b-0 last:pb-0">
                                    <div className="rounded-full bg-muted p-1 text-muted-foreground mt-0.5">
                                        <Clock className="size-3" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-medium text-foreground">{log.description}</p>
                                        <p className="text-[11px] text-muted-foreground">
                                            By <span className="text-foreground">{log.user}</span> on{' '}
                                            {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Supervisor Review Modal */}
            <Dialog open={reviewModalOpen} onOpenChange={setReviewModalOpen}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg text-[#7D1838] dark:text-[#C8A96B] flex items-center gap-2">
                            <ShieldCheck className="size-5" />
                            Sign Off Discrepancy
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Sign off on reconciliation {reconciliation.reference_number}. This confirms supervisor verification of physical counts and notes.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleReviewSubmit} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="review_notes" className="text-xs">Supervisor Sign-off Notes</Label>
                            <Textarea
                                id="review_notes"
                                rows={3}
                                placeholder="Enter any notes or resolution instructions for this discrepancy..."
                                value={reviewNotes}
                                onChange={(e) => setReviewNotes(e.target.value)}
                                className="text-xs border-input bg-background"
                            />
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setReviewModalOpen(false)}
                                disabled={processing}
                                className="text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={processing}
                                className="bg-[#7D1838] hover:bg-[#6b122d] text-white text-xs font-semibold"
                            >
                                {processing && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                Confirm Sign Off
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Approval Modal */}
            <Dialog open={approveModalOpen} onOpenChange={setApproveModalOpen}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg text-[#7D1838] dark:text-[#C8A96B] flex items-center gap-2">
                            <CheckCircle2 className="size-5" />
                            Approve &amp; Close Reconciliation
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Officially approve {reconciliation.reference_number} and lock the reconciliation record.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleApproveSubmit} className="space-y-4 pt-2">
                        <p className="text-xs text-foreground">
                            Are you sure you want to approve this reconciliation? The session will be marked as{' '}
                            <strong>Reconciled</strong>.
                        </p>

                        <DialogFooter className="gap-2 sm:gap-0 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setApproveModalOpen(false)}
                                disabled={processing}
                                className="text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={processing}
                                className="bg-[#7D1838] hover:bg-[#6b122d] text-white text-xs font-semibold"
                            >
                                {processing && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                Approve &amp; Close
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </PageShell>
    );
}

CashReconciliationShow.layout = {
    breadcrumbs: [
        { title: 'Finance', href: '/payments' },
        { title: 'Cash Reconciliation', href: '/finance/reconciliations' },
        { title: 'Details', href: '#' },
    ],
};
