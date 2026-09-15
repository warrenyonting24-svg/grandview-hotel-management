import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import PaymentController, {
    index,
} from '@/actions/App/Http/Controllers/PaymentController';
import ReservationController from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import PaymentStatusBadge from '@/components/payment-status-badge';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import type { Payment } from '@/types';

type ReservationSummary = {
    total: number;
    paid: number;
    remaining: number;
};

type Props = {
    payment: Payment;
    reservationSummary: ReservationSummary;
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

const formatMethod = (method: string) => {
    switch (method) {
        case 'cash':
            return 'Cash';
        case 'card':
            return 'Card';
        case 'bank_transfer':
            return 'Bank Transfer';
        case 'other':
            return 'Other';
        default:
            return method.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase());
    }
};

export default function ShowPayment({ payment, reservationSummary }: Props) {
    const reservation = payment.reservation;
    const guest = reservation?.guest;
    const room = reservation?.room;

    return (
        <>
            <Head title={`Payment ${payment.payment_number}`} />
            <PageShell className="max-w-5xl">
                <Heading
                    eyebrow="Finance"
                    title={payment.payment_number}
                    description="Payment receipt and transaction details."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <PaymentStatusBadge status={payment.status} />
                            <Button variant="outline" asChild>
                                <Link href={index()}>
                                    <ArrowLeft className="size-4" />
                                    Payments
                                </Link>
                            </Button>
                            {reservation && (
                                <Button variant="outline" asChild>
                                    <Link href={ReservationController.show(reservation)}>
                                        Reservation
                                    </Link>
                                </Button>
                            )}
                        </div>
                    }
                />

                <div className="grid gap-5 md:grid-cols-2">
                    <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Transaction</p>
                        <h2 className="mt-1 mb-5 font-serif text-2xl">Payment details</h2>
                        <dl className="grid gap-3 text-sm">
                            <div>
                                <dt className="text-muted-foreground text-xs">Amount</dt>
                                <dd className="font-serif text-4xl text-brand-burgundy tabular-nums">
                                    {formatCurrency(payment.amount)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">Payment Method</dt>
                                <dd className="font-medium text-base">
                                    {formatMethod(payment.payment_method)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">Payment Date</dt>
                                <dd className="font-medium">{formatDate(payment.payment_date)}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">Reference Number</dt>
                                <dd className="font-mono text-sm">{payment.reference_number || '—'}</dd>
                            </div>
                            {payment.notes && (
                                <div>
                                    <dt className="text-muted-foreground text-xs">Notes</dt>
                                    <dd className="mt-1 rounded-[5px] border border-border bg-secondary p-3 text-sm">{payment.notes}</dd>
                                </div>
                            )}
                        </dl>
                    </div>

                    {/* Reservation Summary */}
                    <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Settlement</p>
                        <h2 className="mt-1 mb-5 font-serif text-2xl">Reservation summary</h2>
                        <dl className="grid gap-3 text-sm">
                            <div className="flex items-center justify-between border-b border-border pb-2">
                                <dt className="text-muted-foreground">Reservation Total</dt>
                                <dd className="font-semibold">{formatCurrency(reservationSummary.total)}</dd>
                            </div>
                            <div className="flex items-center justify-between border-b border-border pb-2">
                                <dt className="text-muted-foreground">Total Paid</dt>
                                <dd className="font-medium tabular-nums">
                                    {formatCurrency(reservationSummary.paid)}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                                <dt className="text-muted-foreground font-medium">Remaining Balance</dt>
                                <dd className="font-serif text-xl font-medium tabular-nums text-brand-burgundy">
                                    {formatCurrency(reservationSummary.remaining)}
                                </dd>
                            </div>
                        </dl>
                    </div>

                    {/* Guest Information */}
                    <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Guest identity</p>
                        <h2 className="mt-1 mb-5 font-serif text-2xl">Guest</h2>
                        {guest ? (
                            <dl className="grid gap-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground text-xs">Guest Name</dt>
                                    <dd className="font-medium text-base">
                                        {guest.first_name} {guest.last_name}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Email</dt>
                                    <dd className="font-medium">{guest.email || '—'}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Phone</dt>
                                    <dd className="font-medium">{guest.phone || '—'}</dd>
                                </div>
                            </dl>
                        ) : (
                            <p className="text-muted-foreground text-sm">Guest record unavailable.</p>
                        )}
                    </div>

                    {/* Reservation & Stay Details */}
                    <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Reservation context</p>
                        <h2 className="mt-1 mb-5 font-serif text-2xl">Stay</h2>
                        {reservation ? (
                            <dl className="grid grid-cols-2 gap-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground text-xs">Reservation #</dt>
                                    <dd className="font-mono font-medium">{reservation.reservation_number}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Room</dt>
                                    <dd className="font-medium">
                                        {room ? `Room ${room.room_number} (${room.room_type})` : '—'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Check-in</dt>
                                    <dd className="font-medium">{formatDate(reservation.check_in_date)}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Check-out</dt>
                                    <dd className="font-medium">{formatDate(reservation.check_out_date)}</dd>
                                </div>
                            </dl>
                        ) : (
                            <p className="text-muted-foreground text-sm">Reservation record unavailable.</p>
                        )}
                    </div>
                </div>
            </PageShell>
        </>
    );
}

ShowPayment.layout = {
    breadcrumbs: [{ title: 'Payments', href: PaymentController.index() }],
};
