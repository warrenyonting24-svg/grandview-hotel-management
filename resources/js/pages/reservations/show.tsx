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
import { checkIn, checkOut } from '@/actions/App/Http/Controllers/CheckInOutController';
import { store as storeCharge } from '@/actions/App/Http/Controllers/FolioChargeController';
import { create as paymentCreate } from '@/actions/App/Http/Controllers/PaymentController';
import ReservationController, {
    approve,
    cancel,
    edit,
    index,
    moveRoom,
    noShow,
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
    availableRoomsForMove = [],
}: Props) {
    const [checkInOpen, setCheckInOpen] = useState(false);
    const [checkOutOpen, setCheckOutOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [isApproving, setIsApproving] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);
    const [isCheckingIn, setIsCheckingIn] = useState(false);
    const [isCheckingOut, setIsCheckingOut] = useState(false);

    // No-Show modal state
    const [noShowOpen, setNoShowOpen] = useState(false);
    const [isMarkingNoShow, setIsMarkingNoShow] = useState(false);
    const [noShowError, setNoShowError] = useState<string | null>(null);

    // Room Move modal state
    const [moveRoomOpen, setMoveRoomOpen] = useState(false);
    const [selectedDestinationRoomId, setSelectedDestinationRoomId] = useState<string>('');
    const [moveReason, setMoveReason] = useState<string>('Guest requested change');
    const [moveNotes, setMoveNotes] = useState<string>('');
    const [isMovingRoom, setIsMovingRoom] = useState(false);
    const [moveErrors, setMoveErrors] = useState<Record<string, string>>({});

    // Folio Charge Creation modal state
    const [chargeOpen, setChargeOpen] = useState(false);
    const [chargeCategory, setChargeCategory] = useState<FolioChargeCategory>('other');
    const [chargeDescription, setChargeDescription] = useState('');
    const [chargeQuantity, setChargeQuantity] = useState('1');
    const [chargeUnitPrice, setChargeUnitPrice] = useState('');
    const [chargeNotes, setChargeNotes] = useState('');
    const [isPostingCharge, setIsPostingCharge] = useState(false);
    const [chargeErrors, setChargeErrors] = useState<Record<string, string>>({});

    const roomCharges = Number(reservation.room_charges ?? reservation.total_amount);
    const additionalCharges = Number(reservation.additional_charges ?? 0);
    const totalCharges = Number(reservation.total_charges ?? reservation.total_amount);
    const totalPaid = Number(reservation.total_paid ?? 0);
    const remaining = Number(reservation.remaining_balance ?? Math.max(0, totalCharges - totalPaid));
    const isPaid = remaining <= 0;
    const isLocked = reservation.status === 'checked_out' || reservation.status === 'cancelled';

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

    function handleConfirmCheckIn() {
        setIsCheckingIn(true);
        router.post(
            checkIn.url(reservation.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => setCheckInOpen(false),
                onFinish: () => setIsCheckingIn(false),
            },
        );
    }

    function handleConfirmCheckOut() {
        setIsCheckingOut(true);
        router.post(
            checkOut.url(reservation.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => setCheckOutOpen(false),
                onFinish: () => setIsCheckingOut(false),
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

    const numQty = parseInt(chargeQuantity, 10) || 0;
    const numPrice = parseFloat(chargeUnitPrice) || 0;
    const calculatedChargeTotal = Math.max(0, Math.round(numQty * numPrice * 100) / 100);

    function handleChargeSubmit(e: React.FormEvent) {
        e.preventDefault();
        setIsPostingCharge(true);
        setChargeErrors({});

        router.post(
            storeCharge.url(reservation.id),
            {
                charge_category: chargeCategory,
                description: chargeDescription.trim(),
                quantity: numQty,
                unit_price: numPrice,
                notes: chargeNotes.trim() || undefined,
            },
            {
                preserveState: true,
                onSuccess: () => {
                    setChargeOpen(false);
                    setChargeDescription('');
                    setChargeQuantity('1');
                    setChargeUnitPrice('');
                    setChargeNotes('');
                    setIsPostingCharge(false);
                },
                onError: (errs) => {
                    setChargeErrors(errs);
                    setIsPostingCharge(false);
                },
            },
        );
    }

    function handleNoShow() {
        setIsMarkingNoShow(true);
        setNoShowError(null);
        router.patch(
            noShow.url(reservation.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setNoShowOpen(false);
                    setIsMarkingNoShow(false);
                },
                onError: (errs) => {
                    setNoShowError((errs as Record<string, string>).no_show || 'Failed to mark reservation as no-show.');
                    setIsMarkingNoShow(false);
                },
            },
        );
    }

    function handleMoveRoom(e: React.FormEvent) {
        e.preventDefault();
        setIsMovingRoom(true);
        setMoveErrors({});
        router.post(
            moveRoom.url(reservation.id),
            {
                to_room_id: selectedDestinationRoomId,
                reason: moveReason,
                notes: moveNotes || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setMoveRoomOpen(false);
                    setIsMovingRoom(false);
                    setSelectedDestinationRoomId('');
                    setMoveReason('Guest requested change');
                    setMoveNotes('');
                },
                onError: (errs) => {
                    setMoveErrors(errs);
                    setIsMovingRoom(false);
                },
            },
        );
    }

    return (
        <>
            <Head title={`Reservation ${reservation.reservation_number}`} />
            <PageShell className="max-w-6xl space-y-6">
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
                                <a
                                    href={`/reservations/${reservation.id}/registration-card`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="gap-1.5"
                                >
                                    <FileText className="size-3.5" />
                                    Reg Card
                                </a>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={`/reservations/${reservation.id}/folio`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="gap-1.5"
                                >
                                    <Printer className="size-3.5" />
                                    Folio
                                </a>
                            </Button>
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

                {reservation.status === 'no_show' && (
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
                                {reservation.no_show_by?.name &&
                                    ` by ${reservation.no_show_by.name}`}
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
                                {reservation.room.room_type}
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
                            <Button size="sm" variant="outline" asChild>
                                <a
                                    href={`/reservations/${reservation.id}/folio`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="gap-1.5"
                                >
                                    <Printer className="size-3.5" />
                                    Print Folio / Invoice
                                </a>
                            </Button>

                            {canManage && !isLocked && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setChargeOpen(true);
                                        setChargeErrors({});
                                    }}
                                    className="gap-1.5"
                                >
                                    <Plus className="size-3.5" />
                                    Add Charge
                                </Button>
                            )}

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
                                            {reservation.room.room_type}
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
                                                    ({move.to_room.room_type})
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

                        {reservation.status === 'confirmed' && (
                            <Button
                                className="bg-brand-success text-white hover:bg-brand-success/85"
                                onClick={() => setCheckInOpen(true)}
                            >
                                Check In
                            </Button>
                        )}

                        {reservation.status === 'checked_in' && (
                            <>
                                <Button
                                    className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover"
                                    onClick={() => setCheckOutOpen(true)}
                                >
                                    Check Out
                                </Button>
                                <Button
                                    variant="outline"
                                    className="gap-1.5 border-brand-burgundy/30 text-brand-burgundy hover:bg-brand-burgundy/10 dark:text-rose-200"
                                    onClick={() => {
                                        setMoveRoomOpen(true);
                                        setMoveErrors({});
                                    }}
                                >
                                    <ArrowRightLeft className="size-4" />
                                    Move Room
                                </Button>
                            </>
                        )}

                        {reservation.status !== 'cancelled' &&
                            reservation.status !== 'checked_in' &&
                            reservation.status !== 'checked_out' &&
                            reservation.status !== 'no_show' && (
                                <Button variant="outline" asChild>
                                    <Link href={edit(reservation)}>Edit Reservation</Link>
                                </Button>
                            )}

                        {['pending', 'confirmed'].includes(reservation.status) && (
                            <>
                                <Button
                                    variant="outline"
                                    className="gap-1.5 text-amber-700 border-amber-500/40 hover:bg-amber-500/10 dark:text-amber-400"
                                    onClick={() => {
                                        setNoShowOpen(true);
                                        setNoShowError(null);
                                    }}
                                >
                                    <UserX className="size-4" />
                                    Mark No-Show
                                </Button>
                                <Button
                                    variant="outline"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => setCancelOpen(true)}
                                >
                                    Cancel Reservation
                                </Button>
                            </>
                        )}
                    </div>
                )}
            </PageShell>

            {/* Add Folio Charge Dialog */}
            <Dialog open={chargeOpen} onOpenChange={setChargeOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg">Post Folio Charge</DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Post an incidental or service charge to the guest folio for{' '}
                            <strong>{reservation.reservation_number}</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleChargeSubmit} className="space-y-4">
                        {chargeErrors.charge && (
                            <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
                                <AlertTriangle className="size-4 shrink-0" />
                                <span>{chargeErrors.charge}</span>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="charge_category">Charge Category</Label>
                            <NativeSelect
                                id="charge_category"
                                value={chargeCategory}
                                onChange={(e) =>
                                    setChargeCategory(e.target.value as FolioChargeCategory)
                                }
                            >
                                <option value="other">Other Charge</option>
                                <option value="breakfast">Breakfast</option>
                                <option value="extra_bed">Extra Bed</option>
                                <option value="minibar">Minibar</option>
                                <option value="laundry">Laundry</option>
                                <option value="restaurant">Restaurant</option>
                                <option value="room">Room Accommodation</option>
                            </NativeSelect>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="charge_description">Description</Label>
                            <Input
                                id="charge_description"
                                value={chargeDescription}
                                onChange={(e) => setChargeDescription(e.target.value)}
                                placeholder="e.g., Breakfast Buffet (2 guests), Laundry Express"
                                required
                            />
                            {chargeErrors.description && (
                                <p className="text-xs text-destructive">
                                    {chargeErrors.description}
                                </p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="charge_quantity">Quantity</Label>
                                <Input
                                    id="charge_quantity"
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={chargeQuantity}
                                    onChange={(e) => setChargeQuantity(e.target.value)}
                                    required
                                />
                                {chargeErrors.quantity && (
                                    <p className="text-xs text-destructive">
                                        {chargeErrors.quantity}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="charge_unit_price">Unit Price (₱)</Label>
                                <Input
                                    id="charge_unit_price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={chargeUnitPrice}
                                    onChange={(e) => setChargeUnitPrice(e.target.value)}
                                    required
                                />
                                {chargeErrors.unit_price && (
                                    <p className="text-xs text-destructive">
                                        {chargeErrors.unit_price}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Calculated Total Preview */}
                        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-3 text-sm">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                Calculated Total:
                            </span>
                            <span className="font-mono text-base font-bold text-foreground">
                                {formatCurrency(calculatedChargeTotal)}
                            </span>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="charge_notes">Notes (Optional)</Label>
                            <textarea
                                id="charge_notes"
                                value={chargeNotes}
                                onChange={(e) => setChargeNotes(e.target.value)}
                                placeholder="Additional details, itemized voucher numbers, etc."
                                rows={2}
                                className="w-full min-h-[60px] rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            />
                            {chargeErrors.notes && (
                                <p className="text-xs text-destructive">{chargeErrors.notes}</p>
                            )}
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setChargeOpen(false)}
                                disabled={isPostingCharge}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                loading={isPostingCharge}
                                loadingText="Posting..."
                                disabled={
                                    isPostingCharge ||
                                    !chargeDescription.trim() ||
                                    numQty <= 0 ||
                                    numPrice < 0
                                }
                                className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover cursor-pointer"
                            >
                                Post Charge to Folio
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Check-in dialog */}
            <Dialog open={checkInOpen} onOpenChange={setCheckInOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Confirm Check-in</DialogTitle>
                        <DialogDescription>
                            Check in{' '}
                            <strong>
                                {reservation.guest?.first_name} {reservation.guest?.last_name}
                            </strong>{' '}
                            to <strong>Room {reservation.room?.room_number}</strong>?
                        </DialogDescription>
                    </DialogHeader>
                    <div className="text-muted-foreground grid grid-cols-2 gap-3 rounded-[5px] border border-border bg-secondary p-3 text-sm">
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Check-in</p>
                            <p className="font-medium">{formatDate(reservation.check_in_date)}</p>
                        </div>
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Check-out</p>
                            <p className="font-medium">{formatDate(reservation.check_out_date)}</p>
                        </div>
                        {!isPaid && (
                            <div className="col-span-2">
                                <p className="text-xs font-medium uppercase tracking-wide">
                                    Outstanding Balance
                                </p>
                                <p className="font-semibold text-brand-burgundy">
                                    {formatCurrency(remaining)}
                                </p>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCheckInOpen(false)} disabled={isCheckingIn}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            className="bg-brand-success text-white hover:bg-brand-success/85 cursor-pointer"
                            onClick={handleConfirmCheckIn}
                            loading={isCheckingIn}
                            loadingText="Checking In..."
                            disabled={isCheckingIn}
                        >
                            Confirm Check-in
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Check-out dialog */}
            <Dialog open={checkOutOpen} onOpenChange={setCheckOutOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Confirm Check-out</DialogTitle>
                        <DialogDescription>
                            Check out{' '}
                            <strong>
                                {reservation.guest?.first_name} {reservation.guest?.last_name}
                            </strong>{' '}
                            from <strong>Room {reservation.room?.room_number}</strong>?
                        </DialogDescription>
                    </DialogHeader>
                    <div className="text-muted-foreground grid grid-cols-2 gap-3 rounded-[5px] border border-border bg-secondary p-3 text-sm">
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Check-out date</p>
                            <p className="font-medium">{formatDate(reservation.check_out_date)}</p>
                        </div>
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Duration</p>
                            <p className="font-medium">
                                {reservation.number_of_nights}{' '}
                                {reservation.number_of_nights === 1 ? 'night' : 'nights'}
                            </p>
                        </div>
                        <div className="col-span-2">
                            <p className="text-xs font-medium uppercase tracking-wide">Balance</p>
                            {isPaid ? (
                                <p className="font-semibold text-brand-success">Paid in full</p>
                            ) : (
                                <p className="font-semibold text-brand-burgundy">
                                    {formatCurrency(remaining)} outstanding
                                </p>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCheckOutOpen(false)} disabled={isCheckingOut}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover cursor-pointer"
                            onClick={handleConfirmCheckOut}
                            loading={isCheckingOut}
                            loadingText="Checking Out..."
                            disabled={isCheckingOut}
                        >
                            Confirm Check-out
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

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

            {/* No-Show dialog */}
            <Dialog open={noShowOpen} onOpenChange={setNoShowOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg text-amber-700 dark:text-amber-400">
                            Mark as No-Show
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Confirm that guest{' '}
                            <strong>
                                {reservation.guest
                                    ? `${reservation.guest.first_name} ${reservation.guest.last_name}`
                                    : reservation.reservation_number}
                            </strong>{' '}
                            did not arrive for their scheduled stay.
                        </DialogDescription>
                    </DialogHeader>

                    {noShowError && (
                        <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
                            <AlertTriangle className="size-4 shrink-0" />
                            <span>{noShowError}</span>
                        </div>
                    )}

                    <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-4 text-xs space-y-2">
                        <p className="font-medium text-amber-800 dark:text-amber-300">
                            Operational Impact:
                        </p>
                        <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                            <li>
                                The reserved room{' '}
                                <strong>
                                    {reservation.room ? `(Room ${reservation.room.room_number})` : ''}
                                </strong>{' '}
                                will be released and made available for future bookings.
                            </li>
                            <li>Existing payment records and folio charges will remain intact.</li>
                            <li>
                                This action is logged with your user credentials and timestamp.
                            </li>
                            <li>
                                Once marked No-Show, direct check-in will be permanently disabled for this reservation.
                            </li>
                        </ul>
                    </div>

                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setNoShowOpen(false)}
                            disabled={isMarkingNoShow}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="outline"
                            onClick={handleNoShow}
                            loading={isMarkingNoShow}
                            loadingText="Marking No-Show..."
                            disabled={isMarkingNoShow}
                            className="border-amber-500/50 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400 cursor-pointer"
                        >
                            Confirm No-Show
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Move Room / Transfer Dialog */}
            <Dialog open={moveRoomOpen} onOpenChange={setMoveRoomOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg">
                            Move Guest / Transfer Room
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Transfer in-house guest{' '}
                            <strong>
                                {reservation.guest
                                    ? `${reservation.guest.first_name} ${reservation.guest.last_name}`
                                    : reservation.reservation_number}
                            </strong>{' '}
                            to a different available room.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleMoveRoom} className="space-y-4">
                        {moveErrors.room_move && (
                            <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
                                <AlertTriangle className="size-4 shrink-0" />
                                <span>{moveErrors.room_move}</span>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
                            <div>
                                <span className="text-muted-foreground">Current Room:</span>
                                <p className="font-semibold text-foreground text-sm">
                                    {reservation.room ? `Room ${reservation.room.room_number}` : '—'}
                                </p>
                                {reservation.room?.room_type && (
                                    <p className="text-muted-foreground capitalize">
                                        {reservation.room.room_type}
                                    </p>
                                )}
                            </div>
                            <div>
                                <span className="text-muted-foreground">Contracted Rate:</span>
                                <p className="font-semibold text-foreground text-sm">
                                    {formatCurrency(reservation.price_per_night)} / night
                                </p>
                                <p className="text-muted-foreground">
                                    {reservation.number_of_nights} nights total
                                </p>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="to_room_id">Destination Room</Label>
                            {availableRoomsForMove.length === 0 ? (
                                <p className="text-xs text-destructive py-2">
                                    No eligible destination rooms are currently available for this stay duration.
                                </p>
                            ) : (
                                <NativeSelect
                                    id="to_room_id"
                                    value={selectedDestinationRoomId}
                                    onChange={(e) => setSelectedDestinationRoomId(e.target.value)}
                                    required
                                >
                                    <option value="">Select an available destination room...</option>
                                    {availableRoomsForMove.map((rm) => (
                                        <option key={rm.id} value={rm.id}>
                                            Room {rm.room_number} — {titleize(rm.room_type)} (Floor {rm.floor}) — {formatCurrency(rm.price_per_night)}/night
                                        </option>
                                    ))}
                                </NativeSelect>
                            )}
                            {moveErrors.to_room_id && (
                                <p className="text-xs text-destructive">{moveErrors.to_room_id}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="move_reason">Reason for Move</Label>
                            <NativeSelect
                                id="move_reason"
                                value={moveReason}
                                onChange={(e) => setMoveReason(e.target.value)}
                                required
                            >
                                <option value="Guest requested change">Guest requested change</option>
                                <option value="Maintenance / plumbing issue">Maintenance / plumbing issue</option>
                                <option value="AC / climate control issue">AC / climate control issue</option>
                                <option value="Noise complaint">Noise complaint</option>
                                <option value="Room upgrade / courtesy">Room upgrade / courtesy</option>
                                <option value="Management reassignment">Management reassignment</option>
                                <option value="Other">Other</option>
                            </NativeSelect>
                            {moveErrors.reason && (
                                <p className="text-xs text-destructive">{moveErrors.reason}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="move_notes">
                                Notes <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                            </Label>
                            <Input
                                id="move_notes"
                                value={moveNotes}
                                onChange={(e) => setMoveNotes(e.target.value)}
                                placeholder="Additional details or operational context..."
                            />
                            {moveErrors.notes && (
                                <p className="text-xs text-destructive">{moveErrors.notes}</p>
                            )}
                        </div>

                        <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1">
                            <p className="font-semibold text-foreground">Operational & Financial Rules:</p>
                            <p>
                                • Previous room (Room {reservation.room?.room_number}) will automatically transition to <strong>Cleaning</strong>.
                            </p>
                            <p>
                                • Destination room will transition to <strong>Occupied</strong>.
                            </p>
                            <p>
                                • Guest folio maintains contracted accommodation charges without duplicate charges.
                            </p>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setMoveRoomOpen(false)}
                                disabled={isMovingRoom}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                loading={isMovingRoom}
                                loadingText="Transferring Room..."
                                disabled={isMovingRoom || !selectedDestinationRoomId}
                                className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover cursor-pointer"
                            >
                                Complete Transfer
                            </Button>
                        </DialogFooter>
                    </form>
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
