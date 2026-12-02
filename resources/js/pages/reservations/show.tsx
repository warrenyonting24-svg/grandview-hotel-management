import { Form, Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import {
    AlertCircle,
    AlertTriangle,
    ArrowRight,
    ArrowRightLeft,
    CheckCircle,
    Clock,
    CreditCard,
    DollarSign,
    FileText,
    Loader2,
    Lock,
    Plus,
    Printer,
    Receipt,
    ShieldCheck,
    Sparkles,
    UserX,
} from 'lucide-react';
import { create as paymentCreate } from '@/actions/App/Http/Controllers/PaymentController';
import ReservationController, {
    approve,
    cancel,
    edit,
    index,
} from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import { NativeSelect } from '@/components/native-select';
import { PageShell } from '@/components/page-shell';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import RoomImage from '@/components/room-image';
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
import { formatCurrency, titleize } from '@/lib/format';
import type { FolioCharge, FolioChargeCategory, Payment, Reservation, Room } from '@/types';

type Props = {
    reservation: Reservation;
    canManage: boolean;
    availableRoomsForMove?: Room[];
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
        const d = new Date(dateStr);
        return d.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    } catch {
        return dateStr;
    }
};

type LedgerItem = {
    id: string;
    rawDate: string;
    date: string;
    type: 'charge' | 'payment';
    category?: FolioChargeCategory;
    method?: string;
    description: string;
    quantity?: number;
    unit_price?: number;
    amount: number;
    notes?: string | null;
    posted_by?: string;
    reference?: string | null;
};

function getCategoryBadge(category?: FolioChargeCategory) {
    switch (category) {
        case 'room':
            return (
                <span className="inline-flex items-center rounded-full border border-blue-500/25 bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                    Room
                </span>
            );
        case 'extra_bed':
            return (
                <span className="inline-flex items-center rounded-full border border-purple-500/25 bg-purple-500/10 px-2 py-0.5 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                    Extra Bed
                </span>
            );
        case 'breakfast':
            return (
                <span className="inline-flex items-center rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    Breakfast
                </span>
            );
        case 'minibar':
            return (
                <span className="inline-flex items-center rounded-full border border-orange-500/25 bg-orange-500/10 px-2 py-0.5 text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                    Minibar
                </span>
            );
        case 'laundry':
            return (
                <span className="inline-flex items-center rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                    Laundry
                </span>
            );
        case 'restaurant':
            return (
                <span className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Restaurant
                </span>
            );
        default:
            return (
                <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                    Other
                </span>
            );
    }
}

export default function ShowReservation({
    reservation,
    canManage,
}: Props) {
    const [cancelOpen, setCancelOpen] = useState(false);
    const [isApproving, setIsApproving] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);

    const roomCharges = Number(reservation.room_charges ?? reservation.total_amount);
    const additionalCharges = Number(reservation.additional_charges ?? 0);
    const totalCharges = Number(reservation.total_charges ?? reservation.total_amount);
    const totalPaid = Number(reservation.total_paid ?? 0);
    const remaining = Number(reservation.remaining_balance ?? Math.max(0, totalCharges - totalPaid));
    const isPaid = remaining <= 0;
    const isLocked = reservation.status === 'completed' || reservation.status === 'cancelled';

    const pendingPayments = reservation.payments?.filter((p) => p.status === 'pending') ?? [];
    const hasPendingPayment = pendingPayments.length > 0;
    const paymentStatus = (reservation.payment_status as string | undefined) ?? (
        isPaid
            ? 'paid'
            : (hasPendingPayment
                ? 'pending_verification'
                : (totalPaid > 0
                    ? 'partially_paid'
                    : 'unpaid'))
    );

    // Payment verification states
    const [rejectingPayment, setRejectingPayment] = useState<Payment | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [isVerifyingPaymentId, setIsVerifyingPaymentId] = useState<number | null>(null);
    const [isRejectingPayment, setIsRejectingPayment] = useState(false);

    function handleVerifyPayment(payment: Payment) {
        if (!payment.verification) return;
        if (!confirm(`Are you sure you want to verify and approve payment ${payment.payment_number} for ${formatCurrency(payment.amount)}?`)) {
            return;
        }
        setIsVerifyingPaymentId(payment.id);
        router.patch(
            `/payment-verifications/${payment.verification.id}/approve`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsVerifyingPaymentId(null),
            },
        );
    }

    function handleRejectPaymentSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!rejectingPayment?.verification || !rejectionReason.trim()) return;
        setIsRejectingPayment(true);
        router.patch(
            `/payment-verifications/${rejectingPayment.verification.id}/reject`,
            { rejection_reason: rejectionReason.trim() },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRejectingPayment(null);
                    setRejectionReason('');
                },
                onFinish: () => setIsRejectingPayment(false),
            },
        );
    }

    function handleApproveReservation() {
        setIsApproving(true);
        router.patch(
            approve.url(reservation.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsApproving(false),
            },
        );
    }

    function handleConfirmCancel() {
        setIsCancelling(true);
        router.patch(
            cancel.url(reservation.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => setCancelOpen(false),
                onFinish: () => setIsCancelling(false),
            },
        );
    }

    // Build unified chronological activity ledger
    const ledgerItems: LedgerItem[] = [];

    if (reservation.charges) {
        reservation.charges
            .filter((c) => c.status === 'active')
            .forEach((c) => {
                ledgerItems.push({
                    id: `charge-${c.id}`,
                    rawDate: c.charge_date || c.created_at,
                    date: formatDateTime(c.charge_date || c.created_at),
                    type: 'charge',
                    category: c.charge_category,
                    description: c.description,
                    quantity: Number(c.quantity),
                    unit_price: Number(c.unit_price),
                    amount: Number(c.total_amount),
                    notes: c.notes,
                    posted_by: c.creator ? c.creator.name : 'System / Online Booking',
                });
            });
    } else {
        // Fallback initial room charge if charges relation not loaded
        ledgerItems.push({
            id: 'charge-initial',
            rawDate: reservation.created_at,
            date: formatDateTime(reservation.created_at),
            type: 'charge',
            category: 'room',
            description: `Room Accommodation (${reservation.number_of_nights} nights)`,
            quantity: reservation.number_of_nights,
            unit_price: Number(reservation.price_per_night),
            amount: Number(reservation.total_amount),
            notes: 'Room accommodation charge',
            posted_by: 'Booking',
        });
    }

    if (reservation.payments) {
        reservation.payments
            .filter((p) => p.status === 'paid')
            .forEach((p) => {
                ledgerItems.push({
                    id: `payment-${p.id}`,
                    rawDate: p.payment_date ? `${p.payment_date}T00:00:00` : p.created_at,
                    date: formatDateTime(p.created_at || p.payment_date),
                    type: 'payment',
                    method: p.payment_method,
                    description: `Payment (${titleize(p.payment_method)})`,
                    amount: -Number(p.amount),
                    notes: p.notes,
                    reference: p.reference_number,
                    posted_by: p.payment_number,
                });
            });
    }

    // Sort ascending by raw date/timestamp
    ledgerItems.sort(
        (a, b) => new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime(),
    );

    // Calculate cumulative running balance
    let cumulative = 0;
    const ledgerWithBalance = ledgerItems.map((item) => {
        cumulative = Math.round((cumulative + item.amount) * 100) / 100;
        return {
            ...item,
            runningBalance: cumulative,
        };
    });

    return (
        <>
            <Head title={`Reservation ${reservation.reservation_number}`} />
            <PageShell className="space-y-6">
                <Heading
                    eyebrow="Reservation"
                    title={reservation.reservation_number}
                    description={
                        reservation.guest
                            ? `${reservation.guest.first_name} ${reservation.guest.last_name}`
                            : undefined
                    }
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <ReservationStatusBadge status={reservation.status} />
                            {paymentStatus === 'paid' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                    <CheckCircle className="size-3.5" />
                                    Paid
                                </span>
                            )}
                            {paymentStatus === 'pending_verification' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                    <Clock className="size-3.5" />
                                    Payment: Pending Verification
                                </span>
                            )}
                            {paymentStatus === 'partially_paid' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                    <Clock className="size-3.5" />
                                    Partially Paid
                                </span>
                            )}
                            {paymentStatus === 'rejected' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:text-red-400">
                                    <AlertCircle className="size-3.5" />
                                    Payment Rejected
                                </span>
                            )}
                            {paymentStatus === 'unpaid' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                                    Unpaid
                                </span>
                            )}
                            <Button variant="outline" size="sm" asChild>
                                <Link href={index()}>Reservations</Link>
                            </Button>
                        </div>
                    }
                />

                {reservation.status === 'pending' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#E3D7BE] dark:border-[#8C6D27]/40 bg-[#FDFBF7] dark:bg-card p-4 text-sm shadow-sm">
                        <div className="flex items-center gap-3">
                            <Clock className="size-5 shrink-0 text-[#8C6D27] dark:text-[#E2C78E]" />
                            <div>
                                <p className="font-semibold text-[#8C6D27] dark:text-[#E2C78E]">
                                    Awaiting Administrative Approval
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    This customer booking is currently pending. Review the requested
                                    dates and room availability before approving to confirm.
                                </p>
                            </div>
                        </div>
                        {canManage && (
                            <Button
                                type="button"
                                size="sm"
                                variant="gold"
                                onClick={handleApproveReservation}
                                loading={isApproving}
                                loadingText="Approving..."
                                disabled={isApproving}
                                className="font-semibold shadow-xs shrink-0 cursor-pointer"
                            >
                                <CheckCircle className="mr-1.5 size-4" />
                                Approve Reservation
                            </Button>
                        )}
                    </div>
                )}

                {hasPendingPayment && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20 p-4 sm:p-5 text-sm shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3">
                                <Clock className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <p className="font-semibold text-amber-900 dark:text-amber-200">
                                            Payment Pending Verification
                                        </p>
                                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                                            {pendingPayments.length} Payment(s) Awaiting Review
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Customer submitted payment details for verification against merchant/bank statements.
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground font-mono">
                                        {pendingPayments.map((p) => (
                                            <span key={p.id} className="bg-background/80 rounded px-2 py-1 border border-border">
                                                <strong className="text-foreground">{p.payment_number}</strong>: {formatCurrency(p.amount)} ({p.payment_method?.replace('_', ' ')})
                                                {p.reference_number && ` · Ref: ${p.reference_number}`}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {canManage && (
                                <div className="flex items-center gap-2 sm:shrink-0">
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                                        onClick={() => handleVerifyPayment(pendingPayments[0])}
                                        loading={isVerifyingPaymentId === pendingPayments[0].id}
                                        loadingText={`Verifying (${formatCurrency(pendingPayments[0].amount)})...`}
                                        disabled={isVerifyingPaymentId === pendingPayments[0].id}
                                    >
                                        <ShieldCheck className="mr-1.5 size-3.5 text-emerald-300" />
                                        Verify Payment ({formatCurrency(pendingPayments[0].amount)})
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
                                        onClick={() => {
                                            setRejectingPayment(pendingPayments[0]);
                                            setRejectionReason('');
                                        }}
                                    >
                                        Reject
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {false && (
                    <div className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm shadow-sm">
                        <UserX className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="flex-1">
                            <p className="font-semibold text-amber-800 dark:text-amber-300">
                                Marked as No-Show
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Guest did not arrive for this reservation.
                                {reservation.no_show_at &&
                                    ` Recorded on ${formatDateTime(reservation.no_show_at)}`}
                                {''}
                                . The reserved room has been released for future availability.
                            </p>
                        </div>
                    </div>
                )}

                {/* Stay summary strip */}
                <div className="grid grid-cols-2 gap-0 overflow-hidden rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)] divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Room
                        </p>
                        <p className="mt-1.5 font-semibold">
                            {reservation.room ? `Room ${reservation.room.room_number}` : '—'}
                        </p>
                        {reservation.room?.room_type && (
                            <p className="text-muted-foreground text-xs capitalize">
                                {titleize(reservation.room.room_type)}
                            </p>
                        )}
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Check-in
                        </p>
                        <p className="mt-1.5 font-semibold">
                            {formatDate(reservation.check_in_date)}
                        </p>
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Check-out
                        </p>
                        <p className="mt-1.5 font-semibold">
                            {formatDate(reservation.check_out_date)}
                        </p>
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Duration
                        </p>
                        <p className="mt-1.5 font-semibold">
                            {reservation.number_of_nights}{' '}
                            {reservation.number_of_nights === 1 ? 'night' : 'nights'}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {reservation.adults} {reservation.adults === 1 ? 'adult' : 'adults'}
                            {reservation.children > 0 &&
                                `, ${reservation.children} child${
                                    reservation.children > 1 ? 'ren' : ''
                                }`}
                        </p>
                    </div>
                </div>

                {/* ── GUEST FOLIO & CHARGES SECTION ── */}
                <div className="overflow-hidden rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                    <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="flex items-center gap-2">
                                <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">
                                    Financial Ledger
                                </p>
                                {isLocked && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                        <Lock className="size-3" />
                                        Folio Closed
                                    </span>
                                )}
                            </div>
                            <h2 className="font-serif text-lg font-semibold text-foreground">
                                Guest Folio & Settlement
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {canManage && reservation.status !== 'cancelled' && !isPaid && (
                                <Button size="sm" variant="default" asChild>
                                    <Link
                                        href={paymentCreate.url({
                                            query: { reservation_id: reservation.id },
                                        })}
                                        className="gap-1.5"
                                    >
                                        <CreditCard className="size-3.5" />
                                        Record Payment
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Folio Financial KPI Strip */}
                    <div className="grid grid-cols-2 divide-y border-b border-border bg-muted/20 sm:grid-cols-5 sm:divide-x sm:divide-y-0 text-left">
                        <div className="p-4 sm:p-5">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Room Charges
                            </p>
                            <p className="mt-1 font-mono text-base font-bold text-foreground">
                                {formatCurrency(roomCharges)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                {formatCurrency(reservation.price_per_night)}/night
                            </p>
                        </div>
                        <div className="p-4 sm:p-5">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Incidentals / Extra
                            </p>
                            <p className="mt-1 font-mono text-base font-bold text-foreground">
                                {formatCurrency(additionalCharges)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                {reservation.charges
                                    ? `${
                                          reservation.charges.filter(
                                              (c) =>
                                                  c.status === 'active' &&
                                                  c.charge_category !== 'room',
                                          ).length
                                      } line item(s)`
                                    : '0 items'}
                            </p>
                        </div>
                        <div className="p-4 sm:p-5">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Total Charges
                            </p>
                            <p className="mt-1 font-mono text-base font-bold text-foreground">
                                {formatCurrency(totalCharges)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">Gross folio total</p>
                        </div>
                        <div className="p-4 sm:p-5">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Total Paid
                            </p>
                            <p className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                                {formatCurrency(totalPaid)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                {reservation.payments?.filter((p) => p.status === 'paid').length ?? 0}{' '}
                                payment(s)
                            </p>
                        </div>
                        <div className="col-span-2 p-4 sm:col-span-1 sm:p-5 bg-card">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Balance Due
                            </p>
                            {isPaid ? (
                                <div className="mt-1 flex items-baseline gap-1.5">
                                    <span className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                                        ₱0.00
                                    </span>
                                    <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        Settled
                                    </span>
                                </div>
                            ) : (
                                <div className="mt-1 flex items-baseline gap-1.5">
                                    <span className="font-mono text-base font-bold text-brand-burgundy">
                                        {formatCurrency(remaining)}
                                    </span>
                                    <span className="rounded-full bg-brand-burgundy/10 px-1.5 py-0.2 text-[10px] font-semibold text-brand-burgundy">
                                        Due
                                    </span>
                                </div>
                            )}
                            <p className="text-[11px] text-muted-foreground">
                                {isPaid ? 'Paid in full' : hasPendingPayment ? 'Pending verification' : 'Outstanding'}
                            </p>
                        </div>
                    </div>

                    {/* Pending Payments Awaiting Verification */}
                    {pendingPayments.length > 0 && (
                        <div className="border-b border-amber-500/20 bg-amber-500/5 px-4 py-3 sm:px-6">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-2">
                                    <AlertCircle className="size-4 text-amber-600 dark:text-amber-400" />
                                    <div>
                                        <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                                            {pendingPayments.length} Payment{pendingPayments.length > 1 ? 's' : ''} Awaiting Verification
                                        </p>
                                        <p className="text-[11px] text-amber-700 dark:text-amber-400">
                                            Submitted payments must be verified by staff before they are credited to the guest folio.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {pendingPayments.map((p) => (
                                        <div key={p.id} className="flex items-center gap-1.5 rounded border border-amber-500/20 bg-background/80 px-2 py-1">
                                            <span className="font-mono text-xs font-bold text-foreground">
                                                {formatCurrency(p.amount)}
                                            </span>
                                            <span className="text-[10px] text-muted-foreground capitalize">({p.payment_method})</span>
                                            {canManage && (
                                                <>
                                                    <Button
                                                        size="sm"
                                                        className="h-6 bg-emerald-700 px-2 text-[11px] text-white hover:bg-emerald-800"
                                                        onClick={() => handleVerifyPayment(p)}
                                                    >
                                                        <ShieldCheck className="mr-1 size-3" />
                                                        Verify
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-6 border-destructive/30 px-2 text-[11px] text-destructive hover:bg-destructive/10"
                                                        onClick={() => setRejectingPayment(p)}
                                                    >
                                                        Reject
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Folio Activity Ledger Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-left text-sm">
                            <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Date / Time</th>
                                    <th className="px-4 py-3">Category</th>
                                    <th className="px-4 py-3">Description & Notes</th>
                                    <th className="px-4 py-3 text-right">Qty & Unit Rate</th>
                                    <th className="px-4 py-3 text-right">Amount</th>
                                    <th className="px-4 py-3">Posted By / Ref</th>
                                    <th className="px-4 py-3 text-right">Running Balance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {ledgerWithBalance.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-8 text-center text-sm text-muted-foreground"
                                        >
                                            No folio activity recorded.
                                        </td>
                                    </tr>
                                ) : (
                                    ledgerWithBalance.map((item) => {
                                        const isCharge = item.type === 'charge';
                                        return (
                                            <tr
                                                key={item.id}
                                                className="transition-colors hover:bg-muted/20"
                                            >
                                                {/* Date */}
                                                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                                                    {item.date}
                                                </td>

                                                {/* Category */}
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    {isCharge ? (
                                                        getCategoryBadge(item.category)
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                                            <Receipt className="size-3" />
                                                            Payment
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Description & Notes */}
                                                <td className="px-4 py-3">
                                                    <div className="font-medium text-foreground">
                                                        {item.description}
                                                    </div>
                                                    {item.notes && (
                                                        <div className="text-xs text-muted-foreground">
                                                            {item.notes}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Qty & Unit Rate */}
                                                <td className="px-4 py-3 text-right text-xs font-mono text-muted-foreground whitespace-nowrap">
                                                    {isCharge && item.quantity && item.unit_price ? (
                                                        <span>
                                                            {item.quantity} ×{' '}
                                                            {formatCurrency(item.unit_price)}
                                                        </span>
                                                    ) : item.method ? (
                                                        <span className="capitalize">
                                                            {item.method}
                                                        </span>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>

                                                {/* Amount */}
                                                <td
                                                    className={`px-4 py-3 text-right font-mono text-sm font-semibold whitespace-nowrap ${
                                                        isCharge
                                                            ? 'text-foreground'
                                                            : 'text-emerald-700 dark:text-emerald-400'
                                                    }`}
                                                >
                                                    {isCharge
                                                        ? `+${formatCurrency(item.amount)}`
                                                        : formatCurrency(item.amount)}
                                                </td>

                                                {/* Posted By */}
                                                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                                                    <div>{item.posted_by}</div>
                                                    {item.reference && (
                                                        <div className="text-[10px] text-muted-foreground/75">
                                                            Ref: {item.reference}
                                                        </div>
                                                    )}
                                                    {!isCharge && (
                                                        <div className="mt-0.5">
                                                            <a
                                                                href={`/payments/${item.id.replace('payment-', '')}/receipt`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-[10px] font-medium text-[#c59a5b] hover:underline"
                                                            >
                                                                <Receipt className="size-2.5" />
                                                                Receipt
                                                            </a>
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Running Balance */}
                                                <td className="px-4 py-3 text-right font-mono text-xs font-bold whitespace-nowrap">
                                                    {formatCurrency(item.runningBalance)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Details grid */}
                <div className="grid gap-6 md:grid-cols-2">
                    <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">
                            Profile
                        </p>
                        <h2 className="mt-1 mb-4 font-serif text-lg text-foreground">Guest</h2>
                        {reservation.guest ? (
                            <dl className="grid gap-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground text-xs">Name</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {reservation.guest.first_name} {reservation.guest.last_name}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Email</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {reservation.guest.email ?? '—'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Phone</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {reservation.guest.phone ?? '—'}
                                    </dd>
                                </div>
                                {(reservation.guest.address ||
                                    reservation.guest.city ||
                                    reservation.guest.country) && (
                                    <div>
                                        <dt className="text-muted-foreground text-xs">Address</dt>
                                        <dd className="mt-0.5 font-medium">
                                            {[
                                                reservation.guest.address,
                                                reservation.guest.city,
                                                reservation.guest.country,
                                            ]
                                                .filter(Boolean)
                                                .join(', ')}
                                        </dd>
                                    </div>
                                )}
                            </dl>
                        ) : (
                            <p className="text-muted-foreground text-sm">
                                Guest record unavailable.
                            </p>
                        )}
                    </div>

                    {/* Room */}
                    <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">
                            Suite
                        </p>
                        <h2 className="mt-1 mb-4 font-serif text-lg text-foreground">
                            Room Details
                        </h2>
                        {reservation.room ? (
                            <div className="grid gap-4 sm:grid-cols-[minmax(10rem,0.9fr)_1.1fr] sm:items-start">
                                <RoomImage
                                    src={reservation.room.image_url}
                                    alt={`Room ${reservation.room.room_number}`}
                                    className="aspect-[3/2] w-full rounded-md"
                                />
                                <dl className="grid gap-3 text-sm">
                                    <div>
                                        <dt className="text-muted-foreground text-xs">Room</dt>
                                        <dd className="mt-0.5 font-serif text-lg font-semibold">
                                            Room {reservation.room.room_number}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground text-xs">Room Type</dt>
                                        <dd className="mt-0.5 font-medium capitalize">
                                            {titleize(reservation.room.room_type) || '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground text-xs">Capacity</dt>
                                        <dd className="mt-0.5 font-medium">
                                            {reservation.room.capacity} persons
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground text-xs">Floor</dt>
                                        <dd className="mt-0.5 font-medium">
                                            Floor {reservation.room.floor}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        ) : (
                            <p className="text-muted-foreground text-sm">Room record unavailable.</p>
                        )}
                    </div>
                </div>

                {/* Stay timeline */}
                {(reservation.checked_in_at || reservation.checked_out_at) && (
                    <div>
                        <h2 className="mb-4 font-serif text-lg">Activity</h2>
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            {reservation.checked_in_at && (
                                <div>
                                    <dt className="text-muted-foreground text-xs">Checked In</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {new Date(reservation.checked_in_at).toLocaleString(
                                            'en-US',
                                            {
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric',
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            },
                                        )}
                                    </dd>
                                </div>
                            )}
                            {reservation.checked_out_at && (
                                <div>
                                    <dt className="text-muted-foreground text-xs">Checked Out</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {new Date(reservation.checked_out_at).toLocaleString(
                                            'en-US',
                                            {
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric',
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            },
                                        )}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </div>
                )}

                {/* Room Move / Transfer History */}
                {reservation.room_moves && reservation.room_moves.length > 0 && (
                    <div className="overflow-hidden rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <ArrowRightLeft className="size-4 text-brand-gold" />
                            <h2 className="font-serif text-lg font-semibold text-foreground">
                                Room Transfer History
                            </h2>
                        </div>
                        <div className="divide-y divide-border rounded-md border border-border">
                            {reservation.room_moves.map((move) => (
                                <div key={move.id} className="p-4 space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 text-sm font-semibold">
                                            <span className="rounded bg-muted px-2 py-0.5 text-xs">
                                                Room {move.from_room?.room_number ?? '—'}
                                            </span>
                                            <ArrowRight className="size-3.5 text-muted-foreground" />
                                            <span className="rounded bg-brand-burgundy/10 text-brand-burgundy dark:text-brand-gold px-2 py-0.5 text-xs font-bold">
                                                Room {move.to_room?.room_number ?? '—'}
                                            </span>
                                            {move.to_room?.room_type && (
                                                <span className="text-xs text-muted-foreground capitalize">
                                                    ({titleize(move.to_room.room_type)})
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-xs text-muted-foreground">
                                            {formatDateTime(move.moved_at)}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                        <span>
                                            Reason: <strong className="text-foreground">{move.reason}</strong>
                                        </span>
                                        {move.user && (
                                            <span>
                                                Moved by: <strong className="text-foreground">{move.user.name}</strong>
                                            </span>
                                        )}
                                    </div>
                                    {move.notes && (
                                        <p className="text-xs italic text-muted-foreground bg-muted/30 rounded p-2 border border-border/50">
                                            {move.notes}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Notes */}
                {(reservation.special_requests || reservation.notes) && (
                    <div className="space-y-4 border-y border-border py-5">
                        <h2 className="font-serif text-lg">Notes</h2>
                        {reservation.special_requests && (
                            <div>
                                <div className="text-muted-foreground text-xs">Special Requests</div>
                                <div className="mt-1 text-sm">{reservation.special_requests}</div>
                            </div>
                        )}
                        {reservation.notes && (
                            <div>
                                <div className="text-muted-foreground text-xs">Internal Notes</div>
                                <div className="mt-1 text-sm">{reservation.notes}</div>
                            </div>
                        )}
                    </div>
                )}

                {/* Operational actions */}
                {canManage && (
                    <div className="flex flex-col items-stretch gap-3 border-y border-border bg-card py-4 sm:flex-row sm:flex-wrap sm:items-center">
                        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand-gold uppercase sm:mr-2">
                            Available actions
                        </p>

                        {reservation.status === 'pending' && (
                            <Button
                                type="button"
                                disabled={isApproving}
                                onClick={handleApproveReservation}
                                className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover font-semibold"
                            >
                                {isApproving ? (
                                    <>
                                        <Loader2 className="mr-2 size-4 animate-spin text-brand-gold" />
                                        Approving Reservation...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle className="mr-2 size-4 text-brand-gold" />
                                        Approve Reservation
                                    </>
                                )}
                            </Button>
                        )}

                        {hasPendingPayment && (
                            <Button
                                type="button"
                                className="bg-emerald-700 text-white hover:bg-emerald-800 font-semibold"
                                onClick={() => handleVerifyPayment(pendingPayments[0])}
                                disabled={isVerifyingPaymentId === pendingPayments[0].id}
                            >
                                {isVerifyingPaymentId === pendingPayments[0].id ? (
                                    <>
                                        <Loader2 className="mr-2 size-4 animate-spin" />
                                        Verifying Payment...
                                    </>
                                ) : (
                                    <>
                                        <ShieldCheck className="mr-2 size-4 text-emerald-200" />
                                        Verify Payment ({formatCurrency(pendingPayments[0].amount)})
                                    </>
                                )}
                            </Button>
                        )}

                        {reservation.status !== 'cancelled' &&
                            reservation.status !== 'completed' && (
                                <Button variant="outline" asChild>
                                    <Link href={edit(reservation)}>Edit Reservation</Link>
                                </Button>
                            )}

                        {['pending', 'confirmed'].includes(reservation.status) && (
                            <Button
                                variant="outline"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => setCancelOpen(true)}
                            >
                                Cancel Reservation
                            </Button>
                        )}
                    </div>
                )}
            </PageShell>

            {/* Cancel dialog */}
            <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Cancel Reservation</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to cancel{' '}
                            <strong>{reservation.reservation_number}</strong>? This action cannot be
                            undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={isCancelling}>
                            Keep Reservation
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                            onClick={handleConfirmCancel}
                            loading={isCancelling}
                            loadingText="Cancelling..."
                            disabled={isCancelling}
                        >
                            Cancel Reservation
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Reject Payment Dialog */}
            <Dialog
                open={!!rejectingPayment}
                onOpenChange={(open) => {
                    if (!open) {
                        setRejectingPayment(null);
                        setRejectionReason('');
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg text-destructive">
                            Reject Payment
                        </DialogTitle>
                        <DialogDescription>
                            Provide a reason for rejecting this payment of{' '}
                            <strong className="font-mono text-foreground">
                                {rejectingPayment ? formatCurrency(rejectingPayment.amount) : ''}
                            </strong>
                            . The guest will be notified and the reservation balance will remain unpaid.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleRejectPaymentSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="rejection_reason">
                                Rejection Reason <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="rejection_reason"
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="e.g. Invalid reference number, screenshot illegible..."
                                required
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setRejectingPayment(null);
                                    setRejectionReason('');
                                }}
                                disabled={isRejectingPayment}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                loading={isRejectingPayment}
                                loadingText="Rejecting..."
                                disabled={isRejectingPayment || !rejectionReason.trim()}
                                className="cursor-pointer"
                            >
                                Confirm Rejection
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

ShowReservation.layout = {
    breadcrumbs: [{ title: 'Reservations', href: ReservationController.index() }],
};
