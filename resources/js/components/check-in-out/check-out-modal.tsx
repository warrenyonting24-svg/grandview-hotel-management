import { router } from '@inertiajs/react';
import { AlertCircle, AlertTriangle, CheckCircle2, FileText, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { checkOut } from '@/actions/App/Http/Controllers/CheckInOutController';
import { folio } from '@/actions/App/Http/Controllers/ReservationController';
import { NativeSelect } from '@/components/native-select';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { formatCurrency } from '@/lib/format';
import type { PaymentMethod, Reservation } from '@/types';

type CheckOutModalProps = {
    reservation: (Reservation & { total_charges?: number | string; total_paid?: number | string }) | null;
    canOverride?: boolean;
    open: boolean;
    onClose: () => void;
    onSuccess?: () => void;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export function CheckOutModal({
    reservation,
    canOverride = false,
    open,
    onClose,
    onSuccess,
}: CheckOutModalProps) {
    const [paymentAmount, setPaymentAmount] = useState<string>('');
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
    const [reference, setReference] = useState<string>('');
    const [notes, setNotes] = useState<string>('');
    const [overrideBalance, setOverrideBalance] = useState<boolean>(false);
    const [overrideReason, setOverrideReason] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const remaining = Number(reservation?.remaining_balance ?? 0);
    const isPaid = remaining <= 0;

    useEffect(() => {
        if (reservation && open) {
            const rem = Number(reservation.remaining_balance ?? 0);
            setPaymentAmount(rem > 0 ? rem.toFixed(2) : '');
            setPaymentMethod('cash');
            setReference('');
            setNotes('');
            setOverrideBalance(false);
            setOverrideReason('');
            setErrors({});
            setIsSubmitting(false);
        }
    }, [reservation, open]);

    if (!reservation) return null;

    const guestName = reservation.guest
        ? `${reservation.guest.first_name} ${reservation.guest.last_name}`
        : 'Guest';

    const numPaymentAmount = parseFloat(paymentAmount) || 0;
    const remainingAfterPayment = Math.max(0, Math.round((remaining - numPaymentAmount) * 100) / 100);

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!reservation) return;

        setIsSubmitting(true);
        setErrors({});

        router.patch(
            checkOut.url(reservation.id),
            {
                payment_amount: numPaymentAmount > 0 ? numPaymentAmount : null,
                payment_method: numPaymentAmount > 0 ? paymentMethod : null,
                reference_number: reference.trim() || null,
                notes: notes.trim() || null,
                override_unsettled_balance: overrideBalance,
                override_reason: overrideReason.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsSubmitting(false);
                    onClose();
                    onSuccess?.();
                },
                onError: (errs) => {
                    setErrors(errs);
                    setIsSubmitting(false);
                },
            },
        );
    }

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="font-serif text-xl">Guest Check-Out & Folio Settlement</DialogTitle>
                    <DialogDescription className="text-xs">
                        Review outstanding charges, collect payment settlement, and release room to Housekeeping for turnover.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                    {errors.reservation && (
                        <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-destructive">
                            <AlertCircle className="size-4 shrink-0 mt-0.5" />
                            <span>{errors.reservation}</span>
                        </div>
                    )}

                    {/* Folio Summary */}
                    <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between border-b border-border/60 pb-2">
                            <div>
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Guest
                                </span>
                                <p className="font-medium text-foreground text-sm">{guestName}</p>
                            </div>
                            <div className="text-right">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Room
                                </span>
                                <p className="font-serif font-bold text-foreground text-sm">
                                    Room {reservation.room?.room_number ?? '—'}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                            <div>
                                <span>Check-out Date:</span>{' '}
                                <strong className="text-foreground">{formatDate(reservation.check_out_date)}</strong>
                            </div>
                            <div>
                                <span>Reservation:</span>{' '}
                                <strong className="font-mono text-foreground">{reservation.reservation_number}</strong>
                            </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-border/60 pt-2 font-medium">
                            <span className="text-muted-foreground">Outstanding Balance:</span>
                            {isPaid ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-brand-success">
                                    <CheckCircle2 className="size-3.5" /> Paid in full
                                </span>
                            ) : (
                                <span className="font-serif text-base font-bold text-brand-burgundy dark:text-rose-400">
                                    {formatCurrency(remaining)}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Settlement Section if Balance Exists */}
                    {!isPaid && (
                        <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-foreground">Collect Settlement Payment</span>
                                <span className="text-[11px] text-muted-foreground">
                                    Remaining: {formatCurrency(remainingAfterPayment)}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                    <Label htmlFor="checkout_payment_amount" className="text-[11px]">
                                        Amount (₱)
                                    </Label>
                                    <Input
                                        id="checkout_payment_amount"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max={remaining}
                                        value={paymentAmount}
                                        onChange={(e) => setPaymentAmount(e.target.value)}
                                        className="mt-1 h-9 text-xs"
                                        placeholder="0.00"
                                    />
                                    {errors.payment_amount && (
                                        <p className="mt-1 text-[11px] text-destructive">{errors.payment_amount}</p>
                                    )}
                                </div>

                                <div>
                                    <Label htmlFor="checkout_payment_method" className="text-[11px]">
                                        Payment Method
                                    </Label>
                                    <NativeSelect
                                        id="checkout_payment_method"
                                        value={paymentMethod}
                                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                                        className="mt-1 h-9 text-xs"
                                    >
                                        <option value="cash">Cash</option>
                                        <option value="credit_card">Credit Card</option>
                                        <option value="debit_card">Debit Card</option>
                                        <option value="bank_transfer">Bank Transfer</option>
                                        <option value="online">Online Payment</option>
                                    </NativeSelect>
                                </div>
                            </div>

                            <div>
                                <Label htmlFor="checkout_ref" className="text-[11px]">
                                    Reference / Authorization # (Optional)
                                </Label>
                                <Input
                                    id="checkout_ref"
                                    value={reference}
                                    onChange={(e) => setReference(e.target.value)}
                                    placeholder="Receipt #, Terminal Auth, or Check #"
                                    className="mt-1 h-9 text-xs"
                                />
                            </div>

                            {/* Manager Override for Unsettled Balances */}
                            {remainingAfterPayment > 0 && canOverride && (
                                <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 mt-2">
                                    <div className="flex items-center gap-2">
                                        <Checkbox
                                            id="override_balance"
                                            checked={overrideBalance}
                                            onCheckedChange={(checked) => setOverrideBalance(!!checked)}
                                        />
                                        <Label
                                            htmlFor="override_balance"
                                            className="cursor-pointer font-semibold text-amber-800 dark:text-amber-300"
                                        >
                                            Manager Override (Allow checkout with {formatCurrency(remainingAfterPayment)} due)
                                        </Label>
                                    </div>
                                    {overrideBalance && (
                                        <div>
                                            <Input
                                                placeholder="Mandatory reason for override..."
                                                value={overrideReason}
                                                onChange={(e) => setOverrideReason(e.target.value)}
                                                className="h-8 text-xs bg-card"
                                                required
                                            />
                                            {errors.override_reason && (
                                                <p className="mt-1 text-[11px] text-destructive">{errors.override_reason}</p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {remainingAfterPayment > 0 && !canOverride && (
                                <div className="flex items-center gap-1.5 rounded-lg border border-destructive/25 bg-destructive/10 p-2.5 text-destructive text-[11px]">
                                    <AlertTriangle className="size-4 shrink-0" />
                                    <span>Full settlement required before check-out, or request manager authorization.</span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Folio Link */}
                    <div className="flex items-center justify-between pt-1">
                        <a
                            href={folio.url(reservation.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-brand-burgundy hover:underline"
                        >
                            <FileText className="size-3.5" /> View Guest Folio Details
                        </a>
                        <span className="text-[11px] text-muted-foreground">
                            Room transitions to <strong>Cleaning</strong> on completion.
                        </span>
                    </div>

                    <DialogFooter className="mt-2 gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            size="sm"
                            loading={isSubmitting}
                            loadingText="Completing checkout..."
                            disabled={
                                isSubmitting ||
                                (!isPaid && remainingAfterPayment > 0 && !overrideBalance)
                            }
                            className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover cursor-pointer"
                        >
                            Complete Check-Out
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
