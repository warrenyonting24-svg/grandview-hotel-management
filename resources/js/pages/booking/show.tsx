import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle,
    Clock,
    CreditCard,
    FileText,
    Info,
    Loader2,
    Mail,
    Phone,
    Printer,
    Receipt,
    ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import CustomerBookingController, {
    receipt,
} from '@/actions/App/Http/Controllers/CustomerBookingController';
import { BookingProgress } from '@/components/booking/booking-progress';
import { CustomerNextStep } from '@/components/customer-next-step';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import RoomImage from '@/components/room-image';
import ReservationStatusBadge from '@/components/reservation-status-badge';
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
import { formatCurrency, formatDate, formatDateRange } from '@/lib/format';
import { store as storeCustomerPayment } from '@/routes/customer/reservations/payments';
import type { Reservation } from '@/types';
const formatRoomTypeName = (type: unknown) => {
    const str =
        typeof type === 'string'
            ? type
            : type && typeof type === 'object'
              ? ((type as { name?: string; slug?: string }).name ??
                (type as { slug?: string }).slug ??
                '')
              : '';
    const clean = str.replace(/[-_]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
    if (clean.toLowerCase() === 'suite') {
        return 'Suite';
    }
    return `${clean} Room`;
};

type Props = { reservation: Reservation; justBooked?: boolean };

export default function CustomerReservation({ reservation, justBooked = false }: Props) {
    const totalPaid = Number(reservation.total_paid ?? 0);
    const remaining = Number(reservation.remaining_balance ?? reservation.total_amount);
    const isPaid = remaining <= 0;
    const pendingPayment = reservation.payments?.find((p) => p.status === 'pending');
    const hasPendingPayment = Boolean(pendingPayment);
    const rejectedPayment = reservation.payments?.find((p) => p.status === 'rejected');
    const paymentStatus = (reservation.payment_status as string | undefined) ?? (
        isPaid
            ? 'paid'
            : (hasPendingPayment
                ? 'pending_verification'
                : (totalPaid > 0
                    ? 'partially_paid'
                    : (rejectedPayment ? 'rejected' : 'unpaid')))
    );

    const [showConfirmationBanner, setShowConfirmationBanner] = useState(() => {
        if (justBooked) return true;
        if (typeof window !== 'undefined') {
            return new URLSearchParams(window.location.search).get('just_booked') === '1';
        }
        return false;
    });

    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState(remaining > 0 ? String(remaining) : '');
    const [paymentMethod, setPaymentMethod] = useState<'gcash' | 'bank_transfer' | 'credit_card' | 'cash'>('gcash');
    const [referenceNumber, setReferenceNumber] = useState('');
    const [paymentNotes, setPaymentNotes] = useState('');
    const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
    const [paymentErrors, setPaymentErrors] = useState<Record<string, string>>({});

    const handlePaymentSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmittingPayment(true);
        setPaymentErrors({});

        router.post(
            storeCustomerPayment(reservation).url,
            {
                amount: paymentAmount,
                payment_method: paymentMethod,
                reference_number: referenceNumber,
                notes: paymentNotes,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setPaymentModalOpen(false);
                    setReferenceNumber('');
                    setPaymentNotes('');
                },
                onError: (errors) => {
                    setPaymentErrors(errors as Record<string, string>);
                },
                onFinish: () => {
                    setIsSubmittingPayment(false);
                },
            }
        );
    };

    return (
        <>
            <Head title={`Reservation ${reservation.reservation_number}`} />
            <PageShell className="space-y-6">
                <Heading
                    eyebrow="Guest Portal"
                    title={reservation.reservation_number}
                    description="Your stay record, room details, and payment summary."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <ReservationStatusBadge status={reservation.status} />
                            {paymentStatus === 'paid' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                    <CheckCircle className="size-3.5" />
                                    Payment: Paid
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
                                    Payment: Partially Paid
                                </span>
                            )}
                            {paymentStatus === 'rejected' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:text-red-400">
                                    <AlertCircle className="size-3.5" />
                                    Payment: Rejected
                                </span>
                            )}
                            {paymentStatus === 'unpaid' && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                                    Payment: Unpaid
                                </span>
                            )}
                            {(reservation.status === 'pending' || reservation.status === 'confirmed') && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="border-destructive/40 text-destructive hover:bg-destructive/10"
                                    onClick={() => {
                                        if (window.confirm('Are you sure you want to cancel this reservation?')) {
                                            router.post(`/account/reservations/${reservation.id}/cancel`);
                                        }
                                    }}
                                >
                                    Cancel Reservation
                                </Button>
                            )}
                            <Button variant="outline" size="sm" asChild>
                                <Link href={CustomerBookingController.reservations()}>My Reservations</Link>
                            </Button>
                        </div>
                    }
                />

                {showConfirmationBanner && (
                    <div className="rounded-2xl border border-border bg-card p-3.5 shadow-xs">
                        <BookingProgress currentStep={5} />
                    </div>
                )}

                {showConfirmationBanner && (
                    <section
                        aria-label="Booking Confirmation"
                        className="overflow-hidden rounded-2xl border-2 border-[#C8A96B] bg-gradient-to-br from-[#0F1C2E] via-[#142338] to-[#1C3252] p-6 sm:p-7 text-white shadow-xl"
                    >
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                            <div className="space-y-2">
                                <div className="inline-flex items-center gap-2 rounded-full bg-[#C8A96B]/25 border border-[#C8A96B]/50 px-3 py-1 text-xs font-semibold text-[#E2C78E] uppercase tracking-wider">
                                    <CheckCircle className="size-4 text-[#C8A96B]" />
                                    {reservation.status === 'confirmed' ? 'Booking Confirmed' : 'Reservation Request Received'}
                                </div>
                                <h2 className="font-serif text-2xl sm:text-3xl text-white font-medium">
                                    {reservation.status === 'confirmed'
                                        ? 'Your stay at Grandview Hotel & Suites is confirmed.'
                                        : 'Your reservation request has been submitted for approval.'}
                                </h2>
                                <p className="text-xs sm:text-sm text-[#E4D9CC] max-w-2xl leading-relaxed">
                                    Reservation <strong className="text-white font-mono">{reservation.reservation_number}</strong> for Room {reservation.room?.room_number ?? 'Suite'} ({reservation.room?.room_type ? formatRoomTypeName(reservation.room.room_type) : 'Luxury Suite'}) from {formatDate(reservation.check_in_date)} to {formatDate(reservation.check_out_date)}.
                                </p>
                                <div className="flex flex-wrap items-center gap-4 pt-1.5 text-xs text-[#E4D9CC]">
                                    <div>
                                        <span className="text-[#E4D9CC]/70">Total Stay: </span>
                                        <strong className="text-white font-serif text-sm">{formatCurrency(reservation.total_amount)}</strong>
                                    </div>
                                    <span className="text-[#E4D9CC]/50">·</span>
                                    <div>
                                        <span className="text-[#E4D9CC]/70">Payment Status: </span>
                                        <strong className="text-[#C8A96B] capitalize">
                                            {paymentStatus === 'paid'
                                                ? 'Paid in Full'
                                                : (paymentStatus === 'pending_verification'
                                                    ? 'Pending Verification'
                                                    : (paymentStatus === 'partially_paid'
                                                        ? 'Partially Paid'
                                                        : (paymentStatus === 'rejected' ? 'Rejected' : 'Unpaid')))}
                                        </strong>
                                    </div>
                                    <span className="text-[#E4D9CC]/50">·</span>
                                    <div>
                                        <span className="text-[#E4D9CC]/70">Guests: </span>
                                        <strong className="text-white">
                                            {reservation.adults} Adult{reservation.adults === 1 ? '' : 's'}
                                            {Number(reservation.children) > 0 ? `, ${reservation.children} Children` : ''}
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0 pt-2 sm:pt-0">
                                <Button
                                    variant="gold"
                                    size="sm"
                                    onClick={() => {
                                        document.getElementById('stay-details-section')?.scrollIntoView({ behavior: 'smooth' });
                                    }}
                                    className="font-semibold shadow-xs cursor-pointer"
                                >
                                    View My Reservation
                                </Button>
                                <Button
                                    asChild
                                    variant="ghost"
                                    size="sm"
                                    className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                >
                                    <Link href="/dashboard">
                                        Return to Dashboard
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </section>
                )}

                {/* Context-Aware "Next Step" Guidance Card */}
                <CustomerNextStep reservation={reservation} />

                {reservation.status === 'pending' && !showConfirmationBanner && (
                    <div className="rounded-2xl border border-[#E3D7BE] dark:border-[#8C6D27]/40 bg-[#FDFBF7] dark:bg-card p-5 shadow-sm">
                        <div className="flex items-start gap-4">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#C8A96B]/15 text-[#8C6D27] dark:text-[#E2C78E]">
                                <Clock className="size-5" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6D27] dark:text-[#E2C78E]">
                                    Awaiting Approval
                                </p>
                                <p className="text-sm font-medium text-foreground">
                                    Your reservation request has been received and is awaiting approval from Grandview Hotel & Suites.
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Our hospitality team will review your booking details shortly. Once approved, your reservation status will update to Confirmed.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {reservation.status === 'confirmed' && (
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                        <div className="flex items-start gap-4">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-burgundy/10 text-brand-burgundy">
                                <CheckCircle className="size-5" />
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-burgundy">
                                        Confirmed Reservation
                                    </p>
                                    {hasPendingPayment && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 px-2 py-0.5 text-[10px] font-semibold">
                                            <Clock className="size-3" />
                                            Payment: Pending Verification
                                        </span>
                                    )}
                                    {isPaid && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold">
                                            <CheckCircle className="size-3" />
                                            Payment: Verified & Settled
                                        </span>
                                    )}
                                </div>
                                <p className="text-sm font-medium text-foreground">
                                    {hasPendingPayment
                                        ? 'Your reservation is confirmed. Your submitted payment is currently awaiting verification by our finance department.'
                                        : (isPaid
                                            ? 'Your reservation is confirmed and your folio is settled in full. We look forward to welcoming you to Grandview Hotel & Suites.'
                                            : 'Your reservation is confirmed. We look forward to welcoming you to Grandview Hotel & Suites.')}
                                </p>
                                {hasPendingPayment && (
                                    <p className="text-xs text-muted-foreground">
                                        Your room hold is secured. Once our team verifies your payment reference against bank records, your balance due will update automatically.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {reservation.payments?.some((p) => p.status === 'rejected') && (
                    <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/90 dark:bg-red-950/20 p-5 sm:p-6 shadow-sm space-y-4">
                        <div className="flex items-start gap-4">
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-red-600/10 text-red-600 dark:text-red-400">
                                <AlertCircle className="size-6" />
                            </div>
                            <div className="space-y-1 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-red-700 dark:text-red-400">
                                        Payment Verification Update
                                    </p>
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold">
                                        <ShieldCheck className="size-3" />
                                        Room Reserved · Stay Active
                                    </span>
                                </div>
                                <p className="text-sm font-medium text-foreground">
                                    Your suite remains held under your name. However, our finance department could not verify one or more previous payments against bank records.
                                </p>
                            </div>
                        </div>

                        {/* Rejection Notes Itemized */}
                        <div className="rounded-xl border border-red-200 dark:border-red-900/40 bg-white/90 dark:bg-card/90 p-4 space-y-2 text-xs">
                            <p className="font-semibold text-foreground">Review Reason from Finance:</p>
                            {reservation.payments
                                .filter((p) => p.status === 'rejected')
                                .map((p) => (
                                    <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-red-800 dark:text-red-300 border-t border-red-100 dark:border-red-900/30 pt-2 first:border-0 first:pt-0">
                                        <span>
                                            <strong>{p.payment_number}</strong> ({p.payment_method?.replace('_', ' ')}):{' '}
                                            {p.verification?.rejection_reason || 'Reference number does not match merchant settlement statement.'}
                                        </span>
                                        {p.reference_number && (
                                            <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                                                Submitted Ref: {p.reference_number}
                                            </span>
                                        )}
                                    </div>
                                ))}
                        </div>

                        {/* 3 Clear Recovery Pathways */}
                        <div className="grid gap-3 sm:grid-cols-3 pt-1">
                            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 space-y-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                        <CreditCard className="size-4 text-brand-burgundy shrink-0" />
                                        <span>Option 1: Re-submit Online</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Have your receipt or corrected reference number? Re-submit your payment details now for quick verification.
                                    </p>
                                </div>
                                {!isPaid && reservation.status !== 'cancelled' && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            setPaymentAmount(remaining > 0 ? String(remaining) : '');
                                            setPaymentModalOpen(true);
                                        }}
                                        className="w-full bg-brand-burgundy hover:bg-brand-burgundy/90 text-white text-xs font-semibold cursor-pointer"
                                    >
                                        Re-submit Reference
                                    </Button>
                                )}
                            </div>

                            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 space-y-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                        <CheckCircle className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        <span>Option 2: Settle at Front Desk</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Prefer to pay in person? You may settle your balance of <strong className="text-foreground">{formatCurrency(remaining)}</strong> in cash or card at the Front Desk upon check-in.
                                    </p>
                                </div>
                                <span className="text-[11px] font-medium text-muted-foreground">
                                    Room remains reserved for stay dates
                                </span>
                            </div>

                            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 space-y-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                        <Phone className="size-4 text-brand-gold shrink-0" />
                                        <span>Option 3: Hotel Concierge</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Questions about your payment? Our team is available 24/7 to verify your booking directly.
                                    </p>
                                </div>
                                <div className="space-y-1 text-xs text-muted-foreground pt-1">
                                    <p className="flex items-center gap-1.5">
                                        <Phone className="size-3 text-brand-gold" />
                                        <a href="tel:+63281234567" className="text-foreground font-medium hover:underline">+63 (2) 8123-4567</a>
                                    </p>
                                    <p className="flex items-center gap-1.5">
                                        <Mail className="size-3 text-brand-gold" />
                                        <a href="mailto:reservations@grandviewhotel.com" className="text-foreground font-medium hover:underline">reservations@grandviewhotel.com</a>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
                    <section
                        id="stay-details-section"
                        className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_18px_42px_rgba(15,28,46,0.05)] scroll-mt-20"
                    >
                        <div className="relative">
                            {reservation.room && (
                                <RoomImage
                                    src={reservation.room.image_url}
                                    alt={`Room ${reservation.room.room_number}`}
                                    className="h-72 w-full object-cover md:h-80"
                                    interactive
                                />
                            )}
                            <div className="absolute inset-x-0 bottom-0 bg-[#0F1C2E]/80 px-5 py-4 text-white backdrop-blur-sm">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">
                                    Stay details
                                </p>
                                <p className="mt-2 font-serif text-3xl leading-none">
                                    {reservation.room ? `Room ${reservation.room.room_number}` : 'Reservation'}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-6 p-5 sm:p-6">
                            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-burgundy">
                                        Accommodations
                                    </p>
                                    <h2 className="mt-2 font-serif text-3xl text-foreground">
                                        {reservation.room ? reservation.room.room_type : 'Reserved suite'}
                                    </h2>
                                </div>
                                <ReservationStatusBadge status={reservation.status} />
                            </div>

                            <dl className="grid gap-4 text-sm sm:grid-cols-3">
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Check-in
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {formatDate(reservation.check_in_date)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Check-out
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {formatDate(reservation.check_out_date)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Stay
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground tabular-nums">
                                        {reservation.number_of_nights} {reservation.number_of_nights === 1 ? 'night' : 'nights'}
                                    </dd>
                                </div>
                            </dl>

                            <div className="rounded-2xl border border-[#E3D7BE] dark:border-border bg-[#F8F5EF] dark:bg-secondary/40 p-4">
                                <div className="flex items-center justify-between gap-3 text-sm">
                                    <span className="text-muted-foreground">Stay dates</span>
                                    <span className="font-medium text-foreground">
                                        {formatDateRange(reservation.check_in_date, reservation.check_out_date)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>

                    <div className="space-y-6">
                        <section className="rounded-[1.5rem] border border-border bg-card p-5 shadow-[0_18px_42px_rgba(15,28,46,0.04)] sm:p-6">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">
                                Guest profile
                            </p>
                            <h2 className="mt-2 font-serif text-2xl text-foreground">Guest details</h2>

                            <dl className="mt-5 space-y-4 text-sm">
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Name
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {reservation.guest ? `${reservation.guest.first_name} ${reservation.guest.last_name}` : 'Guest information unavailable'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Email
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {reservation.guest?.email ?? '—'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Phone
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {reservation.guest?.phone ?? '—'}
                                    </dd>
                                </div>
                            </dl>
                        </section>

                        <section
                            id="payment-section"
                            className="rounded-[1.5rem] border border-border bg-card p-5 shadow-[0_18px_42px_rgba(15,28,46,0.04)] sm:p-6 scroll-mt-20"
                        >
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">
                                Folio & Settlement
                            </p>
                            <h2 className="mt-2 font-serif text-2xl text-foreground">Payment summary</h2>

                            <div className="mt-5 space-y-3">
                                <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5">
                                    <span className="text-sm text-muted-foreground">Room Charges</span>
                                    <span className="font-medium text-foreground tabular-nums">
                                        {formatCurrency(reservation.room_charges ?? reservation.total_amount)}
                                    </span>
                                </div>
                                {Number(reservation.additional_charges ?? 0) > 0 && (
                                    <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5">
                                        <span className="text-sm text-muted-foreground">Additional Charges</span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {formatCurrency(reservation.additional_charges ?? 0)}
                                        </span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5">
                                    <span className="text-sm text-muted-foreground font-semibold">Total Charges</span>
                                    <span className="font-semibold text-foreground tabular-nums">
                                        {formatCurrency(reservation.total_charges ?? reservation.total_amount)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5">
                                    <span className="text-sm text-muted-foreground">Payment Status</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                        paymentStatus === 'paid'
                                            ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                                            : (paymentStatus === 'pending_verification'
                                                ? 'bg-amber-600/15 text-amber-800 dark:text-amber-300'
                                                : (paymentStatus === 'partially_paid'
                                                    ? 'bg-amber-600/15 text-amber-800 dark:text-amber-300'
                                                    : (paymentStatus === 'rejected'
                                                        ? 'bg-red-600/10 text-red-700 dark:text-red-400'
                                                        : 'bg-muted text-muted-foreground')))
                                    }`}>
                                        {paymentStatus === 'paid'
                                            ? 'Paid in Full'
                                            : (paymentStatus === 'pending_verification'
                                                ? 'Pending Verification'
                                                : (paymentStatus === 'partially_paid'
                                                    ? 'Partially Paid'
                                                    : (paymentStatus === 'rejected' ? 'Rejected' : 'Unpaid')))}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5">
                                    <span className="text-sm text-muted-foreground">Paid</span>
                                    <span className="font-medium text-brand-success tabular-nums">
                                        {formatCurrency(totalPaid)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 pt-1">
                                    <span className="text-sm font-semibold text-foreground">Balance Due</span>
                                    <span className={`font-semibold tabular-nums ${isPaid ? 'text-brand-success' : 'text-brand-burgundy'}`}>
                                        {isPaid ? 'Paid in full' : formatCurrency(remaining)}
                                    </span>
                                </div>
                            </div>

                            {/* Itemized Folio Line Items if any */}
                            {reservation.charges && reservation.charges.length > 0 && (
                                <div className="mt-6 border-t border-border pt-4">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Itemized Charges
                                    </p>
                                    <div className="mt-2 divide-y divide-border text-xs">
                                        {reservation.charges
                                            .filter((c) => c.status === 'active')
                                            .map((charge) => (
                                                <div key={charge.id} className="flex items-center justify-between py-2">
                                                    <div>
                                                        <span className="font-medium text-foreground">{charge.description}</span>
                                                        {charge.quantity > 1 && (
                                                            <span className="text-muted-foreground ml-1.5 font-mono">
                                                                ({charge.quantity} × {formatCurrency(charge.unit_price)})
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="font-mono font-medium text-foreground">
                                                        {formatCurrency(charge.total_amount)}
                                                    </span>
                                                </div>
                                            ))}
                                    </div>
                                </div>
                            )}

                            {/* Itemized Payments History */}
                            {reservation.payments && reservation.payments.length > 0 && (
                                <div className="mt-6 border-t border-border pt-4">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Payment Records
                                    </p>
                                    <div className="mt-2 divide-y divide-border text-xs">
                                        {reservation.payments.map((p) => (
                                            <div key={p.id} className="py-2.5">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono font-medium text-foreground">{p.payment_number}</span>
                                                            <span className="capitalize text-muted-foreground">({p.payment_method?.replace('_', ' ')})</span>
                                                        </div>
                                                        {p.reference_number && (
                                                            <div className="font-mono text-[11px] text-muted-foreground mt-0.5">
                                                                Ref: {p.reference_number}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 sm:text-right">
                                                        <span className="font-semibold text-foreground tabular-nums">
                                                            {formatCurrency(p.amount)}
                                                        </span>
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                            p.status === 'paid'
                                                                ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                                                                : (p.status === 'rejected'
                                                                    ? 'bg-red-600/10 text-red-700 dark:text-red-400'
                                                                    : 'bg-amber-600/15 text-amber-800 dark:text-amber-300')
                                                        }`}>
                                                            {p.status === 'paid'
                                                                ? 'Verified'
                                                                : (p.status === 'pending'
                                                                    ? 'Pending Verification'
                                                                    : p.status)}
                                                        </span>
                                                        {p.status === 'paid' && (
                                                            <a
                                                                href={receipt.url(p)}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
                                                                title="View or print Official Receipt"
                                                            >
                                                                <Receipt className="size-3" />
                                                                Receipt
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                                {p.status === 'rejected' && p.verification?.rejection_reason && (
                                                    <div className="mt-1.5 rounded-md bg-red-500/10 px-2 py-1 text-[11px] text-red-600 dark:text-red-400">
                                                        <span className="font-semibold">Rejection note:</span> {p.verification.rejection_reason}
                                                    </div>
                                                )}
                                                {p.status === 'pending' && (
                                                    <div className="mt-1 rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-300">
                                                        Payment reference submitted and awaiting verification against merchant settlement records.
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Settlement Guidance */}
                            {!isPaid && reservation.status !== 'cancelled' ? (
                                hasPendingPayment ? (
                                    <div className="mt-5 rounded-xl border border-dashed border-[#C8A96B]/50 bg-[#FDFBF7] dark:bg-card p-3.5 text-xs text-muted-foreground space-y-1.5">
                                        <div className="flex items-start gap-2.5">
                                            <Clock className="size-4 shrink-0 text-[#8C6D27] dark:text-[#E2C78E] mt-0.5" />
                                            <div className="flex-1 space-y-1">
                                                <p className="font-medium text-foreground">Payment Verification in Progress</p>
                                                <p className="leading-relaxed">
                                                    We have received your payment submission of <strong className="text-foreground">{formatCurrency(pendingPayment?.amount ?? remaining)}</strong> ({pendingPayment?.payment_method?.replace('_', ' ')}). Our finance department is verifying this against merchant records.
                                                </p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Your balance due of {formatCurrency(remaining)} will automatically clear once verified. Front Desk settlement is also available upon check-in.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mt-5 rounded-xl border border-dashed border-[#C8A96B]/50 bg-[#FDFBF7] dark:bg-card p-3 text-xs text-muted-foreground">
                                        <div className="flex items-start gap-2.5">
                                            <Info className="size-4 shrink-0 text-[#8C6D27] dark:text-[#E2C78E] mt-0.5" />
                                            <div className="flex-1">
                                                <p className="font-medium text-foreground">Settling Your Balance:</p>
                                                <p className="mt-0.5">
                                                    An outstanding balance of <span className="font-semibold text-foreground">{formatCurrency(remaining)}</span> remains. You may settle online now or in person at the Front Desk upon arrival.
                                                </p>
                                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() => setPaymentModalOpen(true)}
                                                        className="bg-brand-burgundy text-white hover:bg-brand-burgundy/90 text-xs font-semibold shadow-sm"
                                                    >
                                                        <CreditCard className="size-3.5 mr-1.5" />
                                                        Submit Payment Online ({formatCurrency(remaining)})
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )
                            ) : isPaid ? (
                                <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                                    <CheckCircle className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    <span>Payment Complete — Your folio is settled in full.</span>
                                </div>
                            ) : null}
                        </section>
                    </div>
                </div>

                {/* Submit Payment Dialog Modal */}
                <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
                    <DialogContent className="sm:max-w-[500px]">
                        <DialogHeader>
                            <DialogTitle className="font-serif text-xl text-foreground">Submit Payment Details</DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Submit payment information for Reservation #{reservation.reservation_number}. Hotel staff will verify your transaction against our bank/merchant records.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handlePaymentSubmit} className="space-y-4 pt-2">
                            {/* Outstanding balance helper */}
                            <div className="rounded-lg bg-muted/40 border border-border p-3 flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Outstanding Balance:</span>
                                <span className="font-semibold text-brand-burgundy text-sm tabular-nums">
                                    {formatCurrency(remaining)}
                                </span>
                            </div>

                            {/* Rejection Guidance inside Modal */}
                            {rejectedPayment && (
                                <div className="rounded-lg bg-red-50/90 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 text-xs space-y-1">
                                    <p className="font-semibold text-red-800 dark:text-red-300 flex items-center gap-1.5">
                                        <AlertCircle className="size-3.5" />
                                        Previous Submission Note from Finance:
                                    </p>
                                    <p className="text-red-700 dark:text-red-400 pl-5">
                                        {rejectedPayment.verification?.rejection_reason || 'Reference number did not match merchant transaction records.'}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground pt-0.5 pl-5">
                                        Please double-check the transaction / trace number from your e-wallet or bank receipt before submitting below.
                                    </p>
                                </div>
                            )}

                            {/* Payment Method */}
                            <div className="space-y-1.5">
                                <Label htmlFor="modal_payment_method" className="text-xs font-medium">Payment Channel *</Label>
                                <select
                                    id="modal_payment_method"
                                    value={paymentMethod}
                                    onChange={(e) => setPaymentMethod(e.target.value as 'gcash' | 'bank_transfer' | 'credit_card')}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                                >
                                    <option value="gcash">GCash (0917-123-4567 — Grandview Luxury Hotel)</option>
                                    <option value="bank_transfer">BDO Bank Transfer (Acct: 0012-3456-7890)</option>
                                    <option value="credit_card">Credit Card Online Charge</option>
                                </select>
                            </div>

                            {/* Payment Channel Instructions Note */}
                            <div className="rounded-lg bg-[#FDFBF7] dark:bg-card border border-[#C8A96B]/40 p-3 text-xs space-y-1 text-muted-foreground">
                                <p className="font-semibold text-foreground">Payment Instructions:</p>
                                {paymentMethod === 'gcash' && (
                                    <p>
                                        Please send funds via GCash to <strong>0917-123-4567</strong> (Grandview Hotel Inc.). Copy the 13-digit Reference Number from your GCash receipt below.
                                    </p>
                                )}
                                {paymentMethod === 'bank_transfer' && (
                                    <p>
                                        Transfer to BDO Account <strong>0012-3456-7890</strong> (Grandview Luxury Hotel Inc.). Enter the bank confirmation / trace number below.
                                    </p>
                                )}
                                {paymentMethod === 'credit_card' && (
                                    <p>
                                        Enter your card transaction approval / auth code from your bank statement or card terminal slip.
                                    </p>
                                )}
                            </div>

                            {/* Amount */}
                            <div className="space-y-1.5">
                                <Label htmlFor="modal_payment_amount" className="text-xs font-medium">Payment Amount (PHP) *</Label>
                                <Input
                                    id="modal_payment_amount"
                                    type="number"
                                    step="0.01"
                                    min="1"
                                    max={remaining > 0 ? remaining : undefined}
                                    value={paymentAmount}
                                    onChange={(e) => setPaymentAmount(e.target.value)}
                                    placeholder="Enter amount"
                                    required
                                />
                                {paymentErrors.amount && (
                                    <p className="text-xs text-destructive">{paymentErrors.amount}</p>
                                )}
                            </div>

                            {/* Reference Number */}
                            <div className="space-y-1.5">
                                <Label htmlFor="modal_reference_number" className="text-xs font-medium">
                                    Transaction / Reference Number *
                                </Label>
                                <Input
                                    id="modal_reference_number"
                                    type="text"
                                    value={referenceNumber}
                                    onChange={(e) => setReferenceNumber(e.target.value)}
                                    placeholder="e.g. 1009823481234 or TRACE#49102"
                                    required
                                />
                                {paymentErrors.reference_number && (
                                    <p className="text-xs text-destructive">{paymentErrors.reference_number}</p>
                                )}
                            </div>

                            {/* Notes / Remarks */}
                            <div className="space-y-1.5">
                                <Label htmlFor="modal_notes" className="text-xs font-medium">Additional Notes (Optional)</Label>
                                <Input
                                    id="modal_notes"
                                    type="text"
                                    value={paymentNotes}
                                    onChange={(e) => setPaymentNotes(e.target.value)}
                                    placeholder="e.g., Sent from Jane Doe's account"
                                />
                            </div>

                            <DialogFooter className="pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setPaymentModalOpen(false)}
                                    disabled={isSubmittingPayment}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    loading={isSubmittingPayment}
                                    loadingText="Submitting payment..."
                                    disabled={isSubmittingPayment}
                                    className="bg-brand-burgundy text-white hover:bg-brand-burgundy/90 font-semibold cursor-pointer"
                                >
                                    Submit Payment
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </>
    );
}

CustomerReservation.layout = {
    breadcrumbs: [{ title: 'My Reservations', href: CustomerBookingController.reservations() }],
};
