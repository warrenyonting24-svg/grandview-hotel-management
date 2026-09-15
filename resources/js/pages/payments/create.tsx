import { Form, Head, Link } from '@inertiajs/react';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import PaymentController, {
    index,
} from '@/actions/App/Http/Controllers/PaymentController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PaymentMethod } from '@/types';

type ReservationOption = {
    id: number;
    reservation_number: string;
    guest: {
        first_name: string;
        last_name: string;
        email?: string | null;
        phone?: string | null;
    };
    room: {
        room_number: string;
        room_type: string;
    };
    check_in_date: string;
    check_out_date: string;
    total_amount: number;
    total_paid: number;
    remaining_balance: number;
    status: string;
};

type Props = {
    reservations: ReservationOption[];
    selectedReservationId?: number | null;
    methods: PaymentMethod[];
    defaultPaymentDate: string;
};

const formatCurrency = (amount: number) =>
    `₱${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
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

export default function CreatePayment({
    reservations,
    selectedReservationId,
    methods,
    defaultPaymentDate,
}: Props) {
    const [reservationId, setReservationId] = useState<string>(
        selectedReservationId ? String(selectedReservationId) : (reservations[0]?.id ? String(reservations[0].id) : '')
    );
    const [amount, setAmount] = useState<string>('');
    const [paymentMethod, setPaymentMethod] = useState<string>(methods[0] ?? 'cash');
    const [paymentDate, setPaymentDate] = useState<string>(defaultPaymentDate);
    const [referenceNumber, setReferenceNumber] = useState<string>('');
    const [notes, setNotes] = useState<string>('');
    const [reservationSearch, setReservationSearch] = useState<string>('');

    const filteredReservations = useMemo(() => {
        if (!reservationSearch.trim()) return reservations;
        const q = reservationSearch.toLowerCase();
        return reservations.filter(
            (r) =>
                r.reservation_number.toLowerCase().includes(q) ||
                r.guest.first_name.toLowerCase().includes(q) ||
                r.guest.last_name.toLowerCase().includes(q) ||
                r.room.room_number.toLowerCase().includes(q),
        );
    }, [reservations, reservationSearch]);

    const selectedReservation = useMemo(
        () => reservations.find((r) => String(r.id) === reservationId),
        [reservations, reservationId],
    );

    const remainingBalance = selectedReservation ? selectedReservation.remaining_balance : 0;
    const parsedAmount = parseFloat(amount) || 0;
    const isOverpaying = Boolean(selectedReservation && parsedAmount > remainingBalance);
    const isFullyPaid = Boolean(selectedReservation && remainingBalance <= 0);
    const remainingAfterPayment = selectedReservation
        ? Math.max(0, remainingBalance - parsedAmount)
        : 0;

    return (
        <>
            <Head title="Record Payment" />
            <PageShell narrow className="max-w-3xl">
                <Heading
                    eyebrow="Finance"
                    title="Record Payment"
                    description="Allocate a payment to a reservation."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()}>
                                <ArrowLeft className="size-4" />
                                Payments
                            </Link>
                        </Button>
                    }
                />

                <div className="rounded-lg border border-border bg-card px-4 py-6 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:px-6 md:py-8">
                    <Form {...PaymentController.store.form()} options={{ preserveScroll: true }} className="grid gap-8">
                        {({ processing, errors }) => (
                            <>
                                {/* Select Reservation */}
                                <section className="grid gap-5">
                                    <div>
                                        <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Stay context</p>
                                        <h2 className="mt-1 font-serif text-2xl text-foreground">Select reservation</h2>
                                        <p className="mt-1 text-sm text-muted-foreground">Choose the stay this payment belongs to.</p>
                                    </div>

                                    {reservations.length === 0 ? (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                                            There are no active reservations available for payment.
                                        </div>
                                    ) : (
                                        <div className="grid gap-4">
                                            {reservations.length > 5 && (
                                                <div className="grid gap-1">
                                                    <Label htmlFor="res_search" className="text-xs text-muted-foreground">
                                                        Filter reservation list
                                                    </Label>
                                                    <Input
                                                        id="res_search"
                                                        placeholder="Type guest name, res #, or room #..."
                                                        value={reservationSearch}
                                                        onChange={(e) => setReservationSearch(e.target.value)}
                                                        className="h-9 text-sm"
                                                    />
                                                </div>
                                            )}

                                            <div className="grid gap-2">
                                                <Label htmlFor="reservation_id">Reservation</Label>
                                                <select
                                                    id="reservation_id"
                                                    name="reservation_id"
                                                    required
                                                    value={reservationId}
                                                    onChange={(e) => {
                                                        setReservationId(e.target.value);
                                                        setAmount('');
                                                    }}
                                                    className="hms-select"
                                                >
                                                    <option value="">Select a reservation...</option>
                                                    {filteredReservations.map((r) => (
                                                        <option key={r.id} value={r.id}>
                                                            {r.reservation_number} — {r.guest.first_name} {r.guest.last_name} (Room {r.room.room_number}) — Remaining: {formatCurrency(r.remaining_balance)}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.reservation_id} />
                                            </div>
                                        </div>
                                    )}
                                </section>

                                {/* Reservation & Guest Information Display */}
                                {selectedReservation && (
                                    <section className="grid gap-5 rounded-lg border border-border bg-brand-ivory-deep/45 p-4 sm:p-5">
                                        <div>
                                            <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Reservation context</p>
                                            <h2 className="mt-1 font-serif text-xl text-foreground">Guest and stay details</h2>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                                            <div>
                                                <dt className="text-muted-foreground text-xs">Guest</dt>
                                                <dd className="font-medium text-base">
                                                    {selectedReservation.guest.first_name} {selectedReservation.guest.last_name}
                                                </dd>
                                                <dd className="text-muted-foreground text-xs">
                                                    {selectedReservation.guest.phone || selectedReservation.guest.email || 'No contact'}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-muted-foreground text-xs">Room</dt>
                                                <dd className="font-medium text-base">
                                                    Room {selectedReservation.room.room_number}
                                                </dd>
                                                <dd className="text-muted-foreground text-xs capitalize">
                                                    {selectedReservation.room.room_type}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-muted-foreground text-xs">Check-in</dt>
                                                <dd className="font-medium">
                                                    {formatDate(selectedReservation.check_in_date)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-muted-foreground text-xs">Check-out</dt>
                                                <dd className="font-medium">
                                                    {formatDate(selectedReservation.check_out_date)}
                                                </dd>
                                            </div>
                                        </div>

                                        {/* Live Payment Summary Card */}
                                        <div className="mt-1 rounded-lg border border-border bg-card p-4">
                                            <div className="mb-3 text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">
                                                Payment summary
                                            </div>
                                            <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                                                <div>
                                                    <span className="text-muted-foreground text-xs">Reservation Total</span>
                                                    <div className="font-semibold">
                                                        {formatCurrency(selectedReservation.total_amount)}
                                                    </div>
                                                </div>
                                                <div>
                                                    <span className="text-muted-foreground text-xs">Already Paid</span>
                                                    <div className="font-semibold text-brand-success">
                                                        {formatCurrency(selectedReservation.total_paid)}
                                                    </div>
                                                </div>
                                                <div>
                                                    <span className="text-muted-foreground text-xs">Remaining Balance</span>
                                                    <div className="font-semibold text-brand-burgundy">
                                                        {formatCurrency(remainingBalance)}
                                                    </div>
                                                </div>
                                                <div>
                                                    <span className="text-muted-foreground text-xs">Remaining after payment</span>
                                                    <div className={`font-semibold ${isOverpaying ? 'text-destructive' : 'text-foreground'}`}>
                                                        {formatCurrency(remainingAfterPayment)}
                                                    </div>
                                                </div>
                                            </div>

                                            {remainingBalance > 0 && (
                                                <div className="mt-3 flex items-center gap-2">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setAmount(String(remainingBalance))}
                                                        className="text-xs"
                                                    >
                                                        Pay full remaining ({formatCurrency(remainingBalance)})
                                                    </Button>
                                                </div>
                                            )}

                                            {isFullyPaid && (
                                                <div className="mt-3 flex items-center gap-2 text-xs text-brand-success">
                                                    <CheckCircle2 className="size-4" />
                                                    This reservation is already fully paid.
                                                </div>
                                            )}

                                            {isOverpaying && (
                                                <div className="mt-3 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                                                    <AlertCircle className="size-4" />
                                                    <span><strong>Payment amount cannot be recorded.</strong> It exceeds the remaining balance of {formatCurrency(remainingBalance)}.</span>
                                                </div>
                                            )}
                                        </div>
                                    </section>
                                )}

                                {/* Payment Fields */}
                                <section className="grid gap-5 border-t border-border pt-6">
                                    <div>
                                        <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Settlement</p>
                                        <h2 className="mt-1 font-serif text-2xl text-foreground">Payment information</h2>
                                    </div>

                                    <div className="grid gap-6 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="amount">Amount (₱)</Label>
                                            <Input
                                                id="amount"
                                                name="amount"
                                                type="number"
                                                step="0.01"
                                                min="0.01"
                                                max={remainingBalance > 0 ? remainingBalance : undefined}
                                                required
                                                placeholder="0.00"
                                                value={amount}
                                                onChange={(e) => setAmount(e.target.value)}
                                                className={isOverpaying ? 'border-destructive focus-visible:ring-destructive/50' : ''}
                                            />
                                            <InputError message={errors.amount} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="payment_method">Payment Method</Label>
                                            <select
                                                id="payment_method"
                                                name="payment_method"
                                                required
                                                value={paymentMethod}
                                                onChange={(e) => setPaymentMethod(e.target.value)}
                                                className="hms-select"
                                            >
                                                {methods.map((m) => (
                                                    <option key={m} value={m}>
                                                        {formatMethod(m)}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.payment_method} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="payment_date">Payment Date</Label>
                                            <Input
                                                id="payment_date"
                                                name="payment_date"
                                                type="date"
                                                required
                                                value={paymentDate}
                                                onChange={(e) => setPaymentDate(e.target.value)}
                                            />
                                            <InputError message={errors.payment_date} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="reference_number">Reference Number (optional)</Label>
                                            <Input
                                                id="reference_number"
                                                name="reference_number"
                                                placeholder="e.g., TXN-987654 or Bank Ref #"
                                                value={referenceNumber}
                                                onChange={(e) => setReferenceNumber(e.target.value)}
                                            />
                                            <InputError message={errors.reference_number} />
                                        </div>

                                        <div className="col-span-full grid gap-2">
                                            <Label htmlFor="notes">Notes (optional)</Label>
                                            <textarea
                                                id="notes"
                                                name="notes"
                                                rows={3}
                                                placeholder="Add internal notes or payment remarks"
                                                value={notes}
                                                onChange={(e) => setNotes(e.target.value)}
                                                className="hms-textarea resize-y"
                                            />
                                            <InputError message={errors.notes} />
                                        </div>
                                    </div>
                                </section>

                                <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center">
                                    <Button
                                        type="submit"
                                        disabled={processing || isOverpaying || !reservationId || parsedAmount <= 0}
                                    >
                                        {processing ? 'Recording...' : 'Record Payment'}
                                    </Button>
                                    <Button variant="outline" type="button" asChild>
                                        <Link href={index()}>Cancel</Link>
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </div>
            </PageShell>
        </>
    );
}

CreatePayment.layout = {
    breadcrumbs: [
        { title: 'Payments', href: PaymentController.index() },
        { title: 'Record Payment', href: PaymentController.create() },
    ],
};
