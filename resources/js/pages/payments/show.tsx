import { Form, Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowUpRight,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    CreditCard,
    DollarSign,
    Download,
    FileText,
    History,
    Loader2,
    Paperclip,
    Plus,
    Printer,
    RotateCcw,
    Shield,
    ShieldAlert,
    User,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import GuestController from '@/actions/App/Http/Controllers/GuestController';
import PaymentController, {
    create,
    index,
    receipt,
} from '@/actions/App/Http/Controllers/PaymentController';
import ReservationController from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import PaymentStatusBadge from '@/components/payment-status-badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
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
    PaymentAuditTrailItem,
    PaymentDetail,
    PaymentReservationHistoryItem,
} from '@/types';

type ReservationSummary = {
    total: number;
    charges: number;
    paid: number;
    remaining: number;
};

type Props = {
    payment: PaymentDetail;
    reservationSummary: ReservationSummary;
    history: PaymentReservationHistoryItem[];
    auditTrail: PaymentAuditTrailItem[];
    refundThreshold?: number;
    can: {
        refund: boolean;
        refundHighValue?: boolean;
        void: boolean;
        verify: boolean;
        receipt: boolean;
        viewReservation: boolean;
        viewGuest: boolean;
        recordPayment: boolean;
    };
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

const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const formatCurrency = (val: string | number) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num)) return '₱0.00';
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function ShowPayment({
    payment,
    reservationSummary,
    history,
    auditTrail,
    refundThreshold = 10000,
    can,
}: Props) {
    const reservation = payment.reservation;
    const guest = reservation?.guest;
    const room = reservation?.room;

    const [copied, setCopied] = useState(false);
    const [refundModalOpen, setRefundModalOpen] = useState(false);
    const [voidModalOpen, setVoidModalOpen] = useState(false);

    const [refundReason, setRefundReason] = useState('');
    const [refundReference, setRefundReference] = useState('');
    const [refundProcessing, setRefundProcessing] = useState(false);
    const [refundError, setRefundError] = useState<string | null>(null);

    const [voidReason, setVoidReason] = useState('');
    const [voidProcessing, setVoidProcessing] = useState(false);
    const [voidError, setVoidError] = useState<string | null>(null);

    function copyPaymentNumber() {
        navigator.clipboard.writeText(payment.payment_number).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    }

    function handleRefundSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!refundReason.trim() || refundReason.trim().length < 5) {
            setRefundError('Please provide a reason of at least 5 characters for this refund.');
            return;
        }

        setRefundProcessing(true);
        setRefundError(null);

        router.post(
            `/payments/${payment.id}/refund`,
            {
                reason: refundReason.trim(),
                refund_reference: refundReference.trim() || undefined,
            },
            {
                onSuccess: () => {
                    setRefundModalOpen(false);
                    setRefundReason('');
                    setRefundReference('');
                },
                onError: (errors) => {
                    setRefundError(errors.reason || errors.refund_reference || 'Failed to process refund.');
                },
                onFinish: () => setRefundProcessing(false),
            }
        );
    }

    function handleVoidSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!voidReason.trim() || voidReason.trim().length < 5) {
            setVoidError('Please provide a reason of at least 5 characters to void this payment record.');
            return;
        }

        setVoidProcessing(true);
        setVoidError(null);

        router.post(
            `/payments/${payment.id}/void`,
            { reason: voidReason.trim() },
            {
                onSuccess: () => {
                    setVoidModalOpen(false);
                    setVoidReason('');
                },
                onError: (errors) => {
                    setVoidError(errors.reason || 'Failed to void payment.');
                },
                onFinish: () => setVoidProcessing(false),
            }
        );
    }

    return (
        <>
            <Head title={`Payment ${payment.payment_number} — Grandview Hotel & Suites`} />
            <PageShell className="max-w-6xl space-y-6">
                {/* Header */}
                <Heading
                    eyebrow="FINANCIAL AUDIT"
                    title={payment.payment_number}
                    description={`Recorded on ${formatDate(payment.payment_date)} for reservation ${reservation?.reservation_number ?? 'unlinked'}.`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <PaymentStatusBadge status={payment.status} />

                            <Button variant="outline" size="sm" asChild className="border-border/80 text-xs">
                                <Link href={index()}>
                                    <ArrowLeft className="size-3.5 mr-1" />
                                    Payments Ledger
                                </Link>
                            </Button>

                            {can.receipt && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="border-[#D8B56D]/40 text-[#D8B56D] hover:bg-[#D8B56D]/10 text-xs"
                                    asChild
                                >
                                    <Link href={receipt(payment.id)}>
                                        <Printer className="size-3.5 mr-1" />
                                        Print Official Receipt
                                    </Link>
                                </Button>
                            )}

                            {payment.has_proof && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="border-border/80 text-xs hover:border-[#D8B56D]"
                                    asChild
                                >
                                    <a href={`/payments/${payment.id}/proof`} target="_blank" rel="noreferrer">
                                        <Download className="size-3.5 mr-1 text-[#D8B56D]" />
                                        Proof of Payment
                                    </a>
                                </Button>
                            )}

                            {can.verify && (
                                <Button
                                    variant="default"
                                    size="sm"
                                    className="bg-blue-600 text-white hover:bg-blue-700 text-xs"
                                    asChild
                                >
                                    <Link href="/payment-verifications">
                                        <Shield className="size-3.5 mr-1" />
                                        Review in Verification Queue
                                    </Link>
                                </Button>
                            )}

                            {can.recordPayment && reservation && (
                                <Button
                                    variant="default"
                                    size="sm"
                                    className="bg-[#851638] text-white hover:bg-[#6c122e] text-xs"
                                    asChild
                                >
                                    <Link href={create.url({ query: { reservation_id: String(reservation.id) } })}>
                                        <Plus className="size-3.5 mr-1" />
                                        Settle Remaining
                                    </Link>
                                </Button>
                            )}

                            {can.refund && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setRefundModalOpen(true)}
                                    className="border-rose-500/40 text-rose-400 hover:bg-rose-500/10 text-xs"
                                >
                                    <RotateCcw className="size-3.5 mr-1" />
                                    Process Refund
                                </Button>
                            )}

                            {can.void && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setVoidModalOpen(true)}
                                    className="border-amber-500/40 text-amber-400 hover:bg-amber-500/10 text-xs"
                                >
                                    <XCircle className="size-3.5 mr-1" />
                                    Void (Correction)
                                </Button>
                            )}
                        </div>
                    }
                />

                {/* Status Banners for Reversals or Pending status */}
                {payment.status === 'refunded' && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-start gap-3">
                        <RotateCcw className="size-5 text-rose-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="font-semibold text-rose-300 text-sm">
                                This payment was refunded on {formatDateTime(payment.reversed_at)}
                                {payment.reversed_by && ` by ${payment.reversed_by}`}.
                            </p>
                            <p className="text-muted-foreground">
                                <strong>Reason on file:</strong> {payment.reversal_reason ?? 'No detailed reason specified.'}
                            </p>
                            {payment.refund_reference && (
                                <p className="text-muted-foreground font-mono">
                                    <strong>Refund Reference:</strong> {payment.refund_reference}
                                </p>
                            )}
                            <p className="text-[11px] text-muted-foreground">
                                The refunded amount has been deducted from the collected ledger, and the reservation balance has been adjusted accordingly.
                            </p>
                        </div>
                    </div>
                )}

                {payment.status === 'voided' && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-start gap-3">
                        <XCircle className="size-5 text-amber-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="font-semibold text-amber-300 text-sm">
                                This transaction was voided as a correction on {formatDateTime(payment.reversed_at)}
                                {payment.reversed_by && ` by ${payment.reversed_by}`}.
                            </p>
                            <p className="text-muted-foreground">
                                <strong>Reason on file:</strong> {payment.reversal_reason ?? 'Correction of entry error.'}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                This record is retained in the financial history for audit compliance and will not count toward collected revenues.
                            </p>
                        </div>
                    </div>
                )}

                {payment.status === 'pending' && (
                    <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs text-blue-200 flex items-start gap-3">
                        <Clock className="size-5 text-blue-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="font-semibold text-blue-300 text-sm">
                                Payment awaiting finance verification
                            </p>
                            <p className="text-muted-foreground">
                                This payment was recorded and queued for verification. The reservation outstanding balance will reflect this settlement once verified.
                            </p>
                        </div>
                    </div>
                )}

                {/* Main 2-Column Grid */}
                <div className="grid gap-6 lg:grid-cols-3">
                    {/* Left Column (2 spans): Primary Details */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Transaction Card */}
                        <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs">
                            <div className="flex items-center justify-between border-b border-border/60 pb-3">
                                <div>
                                    <span className="text-[#8C6D27] dark:text-[#D8B56D] text-[10px] font-semibold tracking-wider uppercase">
                                        TRANSACTION DETAILS
                                    </span>
                                    <h2 className="mt-0.5 font-serif text-2xl font-bold text-foreground">
                                        Payment Information
                                    </h2>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={copyPaymentNumber}
                                        className="inline-flex items-center gap-1.5 rounded bg-muted/60 px-2.5 py-1 text-xs font-mono text-[#8C6D27] dark:text-[#D8B56D] border border-border/60 hover:bg-muted transition"
                                        title="Click to copy reference"
                                    >
                                        {payment.payment_number}
                                        {copied ? <Check className="size-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="size-3" />}
                                    </button>
                                </div>
                            </div>

                            <div className="grid gap-5 py-5 sm:grid-cols-2">
                                <div>
                                    <dt className="text-xs text-muted-foreground">Payment Amount</dt>
                                    <dd className="font-serif text-3xl font-bold text-foreground tabular-nums mt-0.5">
                                        {formatCurrency(payment.amount)}
                                    </dd>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">
                                        Philippine Pesos (PHP)
                                    </p>
                                </div>

                                <div>
                                    <dt className="text-xs text-muted-foreground">Payment Method</dt>
                                    <dd className="font-medium text-base text-foreground mt-1 flex items-center gap-1.5">
                                        <CreditCard className="size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                                        {payment.payment_method_label}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-muted-foreground">Payment Date</dt>
                                    <dd className="font-medium text-sm text-foreground mt-1">
                                        {formatDate(payment.payment_date)}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-muted-foreground">System Recorded At</dt>
                                    <dd className="text-xs text-muted-foreground mt-1">
                                        {formatDateTime(payment.created_at)}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-muted-foreground">Staff Member (Recorded By)</dt>
                                    <dd className="font-medium text-sm text-foreground mt-1">
                                        {payment.recorded_by?.name ? (
                                            <span className="flex items-center gap-1">
                                                <User className="size-3.5 text-[#8C6D27] dark:text-[#D8B56D]" />
                                                {payment.recorded_by.name}
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground italic">System / Self</span>
                                        )}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-muted-foreground">External Reference / Transaction ID</dt>
                                    <dd className="font-mono text-sm text-foreground mt-1">
                                        {payment.reference_number || <span className="text-muted-foreground">—</span>}
                                    </dd>
                                </div>
                            </div>

                            {payment.notes && (
                                <div className="border-t border-border/60 pt-4">
                                    <dt className="text-xs text-muted-foreground">Internal Notes & Remarks</dt>
                                    <dd className="mt-1.5 rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-foreground whitespace-pre-wrap">
                                        {payment.notes}
                                    </dd>
                                </div>
                            )}

                            {payment.has_proof && (
                                <div className="mt-4 flex items-center justify-between rounded-lg border border-[#D8B56D]/30 bg-[#D8B56D]/5 p-3 text-xs">
                                    <div className="flex items-center gap-2">
                                        <Paperclip className="size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                                        <span className="text-foreground">
                                            A formal payment proof attachment is stored on this record.
                                        </span>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-7 text-xs border-[#D8B56D]/40 text-[#8C6D27] dark:text-[#D8B56D] hover:bg-[#D8B56D]/10"
                                        asChild
                                    >
                                        <a href={`/payments/${payment.id}/proof`} target="_blank" rel="noreferrer">
                                            <Download className="size-3 mr-1" />
                                            View File
                                        </a>
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Related Payments History for this Folio */}
                        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
                            <div className="flex items-center justify-between border-b border-border/60 pb-3">
                                <div>
                                    <span className="text-[#8C6D27] dark:text-[#D8B56D] text-[10px] font-semibold tracking-wider uppercase">
                                        FOLIO TRANSACTION HISTORY
                                    </span>
                                    <h3 className="font-serif text-lg font-bold text-foreground">
                                        All Payments for this Stay
                                    </h3>
                                </div>
                                <span className="text-xs text-muted-foreground">
                                    {history.length} {history.length === 1 ? 'record' : 'records'}
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-border/60 text-muted-foreground font-medium uppercase text-[10px]">
                                            <th className="py-2.5 px-3">Reference</th>
                                            <th className="py-2.5 px-3">Method</th>
                                            <th className="py-2.5 px-3">Date</th>
                                            <th className="py-2.5 px-3 text-right">Amount</th>
                                            <th className="py-2.5 px-3">Status</th>
                                            <th className="py-2.5 px-3">Recorded by</th>
                                            <th className="py-2.5 px-3 text-right"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/40">
                                        {history.map((item) => (
                                            <tr
                                                key={item.id}
                                                className={cn(
                                                    'transition-colors',
                                                    item.is_current ? 'bg-[#D8B56D]/10 font-medium' : 'hover:bg-muted/40'
                                                )}
                                            >
                                                <td className="py-2.5 px-3 font-mono">
                                                    <span className={item.is_current ? 'text-[#8C6D27] dark:text-[#D8B56D] font-bold' : 'text-foreground'}>
                                                        {item.payment_number}
                                                    </span>
                                                    {item.is_current && (
                                                        <span className="ml-1.5 rounded bg-[#D8B56D] px-1 py-0.2 text-[9px] font-bold text-[#0F1C2E]">
                                                            CURRENT
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3 text-foreground">
                                                    {item.payment_method_label}
                                                </td>
                                                <td className="py-2.5 px-3 text-muted-foreground">
                                                    {formatDate(item.payment_date)}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-serif font-semibold text-foreground tabular-nums">
                                                    {formatCurrency(item.amount)}
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <PaymentStatusBadge status={item.status} />
                                                </td>
                                                <td className="py-2.5 px-3 text-muted-foreground">
                                                    {item.recorded_by ?? 'System'}
                                                </td>
                                                <td className="py-2.5 px-3 text-right">
                                                    {!item.is_current && (
                                                        <Button variant="ghost" size="sm" className="h-6 text-[11px] px-2 text-foreground hover:bg-muted" asChild>
                                                            <Link href={`/payments/${item.id}`}>View</Link>
                                                        </Button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Audit Trail */}
                        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-3">
                            <div className="flex items-center gap-2 border-b border-border/60 pb-3">
                                <History className="size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                                <h3 className="font-serif text-lg font-bold text-foreground">
                                    Financial Audit Trail
                                </h3>
                            </div>

                            {auditTrail.length === 0 ? (
                                <p className="text-xs text-muted-foreground italic py-2">
                                    No audit history entries recorded for this payment yet.
                                </p>
                            ) : (
                                <div className="space-y-3 pt-1">
                                    {auditTrail.map((log) => (
                                        <div
                                            key={log.id}
                                            className="flex items-start justify-between gap-3 text-xs border-l-2 border-[#D8B56D]/40 pl-3 py-1"
                                        >
                                            <div className="space-y-0.5">
                                                <p className="font-medium text-foreground">
                                                    {log.description ?? log.action}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Action by <strong className="text-foreground">{log.user ?? 'System'}</strong>
                                                </p>
                                            </div>
                                            <span className="text-[11px] text-muted-foreground shrink-0 font-mono">
                                                {formatDateTime(log.created_at)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Column (1 span): Settlement & Associated Context */}
                    <div className="space-y-6">
                        {/* Reservation Settlement Card */}
                        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4">
                            <span className="text-[#8C6D27] dark:text-[#D8B56D] text-[10px] font-semibold tracking-wider uppercase block">
                                FOLIO SETTLEMENT SUMMARY
                            </span>
                            <h3 className="font-serif text-xl font-bold text-foreground -mt-2">
                                Balance Breakdown
                            </h3>

                            <div className="space-y-2.5 text-xs">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                    <span className="text-muted-foreground">Total Folio Charges</span>
                                    <span className="font-medium text-foreground tabular-nums">
                                        {formatCurrency(reservationSummary.charges || reservationSummary.total)}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                    <span className="text-muted-foreground">Total Payments Settled</span>
                                    <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        {formatCurrency(reservationSummary.paid)}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between pt-1">
                                    <span className="font-medium text-muted-foreground">Remaining Balance</span>
                                    <span className={cn(
                                        'font-serif text-xl font-bold tabular-nums',
                                        reservationSummary.remaining > 0 ? 'text-[#851638]' : 'text-emerald-600 dark:text-emerald-400'
                                    )}>
                                        {formatCurrency(reservationSummary.remaining)}
                                    </span>
                                </div>
                            </div>

                            {reservationSummary.remaining > 0 ? (
                                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                                    <p className="font-medium">Outstanding folio balance remains.</p>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                        Guest must settle before checkout.
                                    </p>
                                    {can.recordPayment && (
                                        <Button
                                            size="sm"
                                            className="mt-2.5 w-full bg-[#851638] text-white hover:bg-[#6c122e] text-xs shadow-xs"
                                            asChild
                                        >
                                            <Link href={create.url({ query: { reservation_id: String(reservation?.id) } })}>
                                                Record Additional Payment
                                            </Link>
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    <span>This reservation folio is completely settled.</span>
                                </div>
                            )}
                        </div>

                        {/* Guest Identity Card */}
                        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-3">
                            <span className="text-[#8C6D27] dark:text-[#D8B56D] text-[10px] font-semibold tracking-wider uppercase block">
                                GUEST INFORMATION
                            </span>

                            {guest ? (
                                <div className="space-y-2.5 text-xs">
                                    <div>
                                        <dt className="text-muted-foreground text-[11px]">Guest Name</dt>
                                        <dd className="font-medium text-sm text-foreground mt-0.5">
                                            {can.viewGuest ? (
                                                <Link
                                                    href={GuestController.show(guest.id)}
                                                    className="hover:text-[#851638] dark:hover:text-[#D8B56D] hover:underline flex items-center gap-1"
                                                >
                                                    {guest.first_name} {guest.last_name}
                                                    <ArrowUpRight className="size-3 opacity-70" />
                                                </Link>
                                            ) : (
                                                `${guest.first_name} ${guest.last_name}`
                                            )}
                                        </dd>
                                    </div>

                                    <div>
                                        <dt className="text-muted-foreground text-[11px]">Email</dt>
                                        <dd className="text-foreground mt-0.5">{guest.email || '—'}</dd>
                                    </div>

                                    <div>
                                        <dt className="text-muted-foreground text-[11px]">Phone</dt>
                                        <dd className="text-foreground mt-0.5">{guest.phone || '—'}</dd>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-muted-foreground italic">
                                    Guest record not linked or unavailable.
                                </p>
                            )}
                        </div>

                        {/* Stay & Room Details Card */}
                        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-3">
                            <span className="text-[#8C6D27] dark:text-[#D8B56D] text-[10px] font-semibold tracking-wider uppercase block">
                                RESERVATION CONTEXT
                            </span>

                            {reservation ? (
                                <div className="space-y-2.5 text-xs">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <dt className="text-muted-foreground text-[11px]">Reservation #</dt>
                                            <dd className="font-mono text-xs font-bold text-foreground mt-0.5">
                                                {can.viewReservation ? (
                                                    <Link
                                                        href={ReservationController.show(reservation.id)}
                                                        className="hover:text-[#851638] dark:hover:text-[#D8B56D] hover:underline flex items-center gap-1"
                                                    >
                                                        {reservation.reservation_number}
                                                        <ArrowUpRight className="size-3 opacity-70" />
                                                    </Link>
                                                ) : (
                                                    reservation.reservation_number
                                                )}
                                            </dd>
                                        </div>

                                        <span className="rounded bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground uppercase border border-border/60">
                                            {reservation.status}
                                        </span>
                                    </div>

                                    <div>
                                        <dt className="text-muted-foreground text-[11px]">Room</dt>
                                        <dd className="font-medium text-foreground mt-0.5">
                                            {room ? `Room ${room.room_number} (${room.room_type})` : 'Unassigned'}
                                        </dd>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/40">
                                        <div>
                                            <dt className="text-muted-foreground text-[11px]">Check-in</dt>
                                            <dd className="text-foreground font-medium">{formatDate(reservation.check_in_date)}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-muted-foreground text-[11px]">Check-out</dt>
                                            <dd className="text-foreground font-medium">{formatDate(reservation.check_out_date)}</dd>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-muted-foreground italic">
                                    Reservation details unavailable.
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Refund Modal Dialog */}
                <Dialog open={refundModalOpen} onOpenChange={setRefundModalOpen}>
                    <DialogContent className="border-border bg-card text-foreground">
                        <DialogHeader>
                            <DialogTitle className="font-serif text-xl flex items-center gap-2 text-rose-600 dark:text-rose-400">
                                <RotateCcw className="size-5" />
                                Process Payment Refund
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Are you sure you want to refund payment <strong>{payment.payment_number}</strong> of{' '}
                                <strong className="text-foreground">{formatCurrency(payment.amount)}</strong>?
                                This action will record an auditable financial reversal and restore the reservation balance.
                            </DialogDescription>
                        </DialogHeader>

                        {parseFloat(String(payment.amount)) > refundThreshold && (
                            <div className={cn(
                                "rounded-lg p-3 text-xs border flex items-start gap-2.5",
                                can.refundHighValue
                                    ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200"
                                    : "bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200"
                            )}>
                                <ShieldAlert className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                                <div>
                                    <p className="font-semibold">
                                        High-Value Refund Threshold (Exceeds {formatCurrency(refundThreshold)})
                                    </p>
                                    <p className="mt-0.5 text-[11px] opacity-90">
                                        {can.refundHighValue
                                            ? "Supervisor / Manager authorization verified for this high-value financial reversal."
                                            : "This refund exceeds the standard limit of ₱10,000.00. Processing requires Manager or Super Admin approval."}
                                    </p>
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleRefundSubmit} className="space-y-4 pt-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="refund_reference" className="text-xs text-foreground">
                                    External Refund Reference / Trace Code
                                </Label>
                                <Input
                                    id="refund_reference"
                                    placeholder="e.g. Bank reversal trace, POS approval code, GCash ref..."
                                    value={refundReference}
                                    onChange={(e) => setRefundReference(e.target.value)}
                                    className="border-input bg-background text-xs text-foreground font-mono"
                                />
                                <p className="text-[10px] text-muted-foreground">Optional external terminal or transaction confirmation code</p>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="refund_reason" className="text-xs text-foreground">
                                    Refund Reason <span className="text-rose-500">*</span>
                                </Label>
                                <Textarea
                                    id="refund_reason"
                                    required
                                    rows={3}
                                    placeholder="State the formal business reason for this refund (minimum 5 characters)..."
                                    value={refundReason}
                                    onChange={(e) => setRefundReason(e.target.value)}
                                    className="border-input bg-background text-xs text-foreground"
                                />
                                {refundError && <p className="text-xs text-rose-500">{refundError}</p>}
                            </div>

                            <DialogFooter className="gap-2 sm:gap-0">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setRefundModalOpen(false)}
                                    disabled={refundProcessing}
                                    className="border-border/80 text-xs text-foreground hover:bg-muted"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={
                                        refundProcessing ||
                                        refundReason.trim().length < 5 ||
                                        (parseFloat(String(payment.amount)) > refundThreshold && !can.refundHighValue)
                                    }
                                    className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                                >
                                    {refundProcessing && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                    Confirm Refund
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Void Modal Dialog */}
                <Dialog open={voidModalOpen} onOpenChange={setVoidModalOpen}>
                    <DialogContent className="border-border bg-card text-foreground">
                        <DialogHeader>
                            <DialogTitle className="font-serif text-xl flex items-center gap-2 text-amber-600 dark:text-amber-400">
                                <XCircle className="size-5" />
                                Void Payment (Financial Correction)
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Voiding payment <strong>{payment.payment_number}</strong> removes it from active financial totals while preserving the permanent ledger record for audit purposes.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleVoidSubmit} className="space-y-4 pt-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="void_reason" className="text-xs text-foreground">
                                    Correction Reason <span className="text-amber-600 dark:text-amber-400">*</span>
                                </Label>
                                <Textarea
                                    id="void_reason"
                                    required
                                    rows={3}
                                    placeholder="Explain why this entry was voided (e.g., duplicate cashier entry, incorrect reservation)..."
                                    value={voidReason}
                                    onChange={(e) => setVoidReason(e.target.value)}
                                    className="border-input bg-background text-xs text-foreground"
                                />
                                {voidError && <p className="text-xs text-amber-600 dark:text-amber-400">{voidError}</p>}
                            </div>

                            <DialogFooter className="gap-2 sm:gap-0">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setVoidModalOpen(false)}
                                    disabled={voidProcessing}
                                    className="border-border/80 text-xs text-foreground hover:bg-muted"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={voidProcessing || voidReason.trim().length < 5}
                                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs"
                                >
                                    {voidProcessing && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                    Confirm Void
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </>
    );
}

ShowPayment.layout = {
    breadcrumbs: [{ title: 'Payments', href: PaymentController.index() }],
};
