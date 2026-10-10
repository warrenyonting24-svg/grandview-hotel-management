import { Head, Link, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    CheckCircle2,
    Clock,
    CreditCard,
    DollarSign,
    FileText,
    HelpCircle,
    Info,
    Loader2,
    Paperclip,
    Search,
    ShieldCheck,
    Upload,
    X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import PaymentController, {
    index,
} from '@/actions/App/Http/Controllers/PaymentController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { PaymentMethod, PaymentMethodOption } from '@/types';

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
    pending_amount: number;
    status: string;
};

type Props = {
    reservations: ReservationOption[];
    selectedReservationId?: number | null;
    methods: PaymentMethodOption[];
    verificationMethods: string[];
    defaultPaymentDate: string;
    maxProofKilobytes: number;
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

export default function CreatePayment({
    reservations,
    selectedReservationId,
    methods,
    verificationMethods = ['bank_transfer', 'gcash'],
    defaultPaymentDate,
    maxProofKilobytes = 5120,
}: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [reservationList, setReservationList] = useState<ReservationOption[]>(reservations);
    const [reservationSearch, setReservationSearch] = useState<string>('');
    const [isSearching, setIsSearching] = useState(false);
    const [proofFile, setProofFile] = useState<File | null>(null);
    const [proofError, setProofError] = useState<string | null>(null);

    const initialResId = selectedReservationId
        ? String(selectedReservationId)
        : reservations[0]?.id
        ? String(reservations[0].id)
        : '';

    const reservationSelectId = useId();
    const methodSelectId = useId();

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        reservation_id: initialResId,
        amount: '',
        payment_method: (methods[0]?.value ?? 'cash') as PaymentMethod,
        payment_date: defaultPaymentDate,
        reference_number: '',
        notes: '',
        requires_verification: false,
        proof: null as File | null,
    });

    // Handle reservation live search
    useEffect(() => {
        if (!reservationSearch.trim()) {
            setReservationList(reservations);
            return;
        }

        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const response = await fetch(
                    `/payments/search-reservations?q=${encodeURIComponent(reservationSearch.trim())}`,
                    {
                        headers: {
                            Accept: 'application/json',
                            'X-Requested-With': 'XMLHttpRequest',
                        },
                    },
                );
                if (response.ok) {
                    const searchResults: ReservationOption[] = await response.json();
                    const currentSelected = reservationList.find((r) => String(r.id) === data.reservation_id);
                    if (currentSelected && !searchResults.some((r) => r.id === currentSelected.id)) {
                        setReservationList([currentSelected, ...searchResults]);
                    } else {
                        setReservationList(searchResults);
                    }
                }
            } catch (error) {
                console.error('Failed to search reservations:', error);
            } finally {
                setIsSearching(false);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [reservationSearch, reservations, data.reservation_id]);

    const selectedReservation = useMemo(
        () => reservationList.find((r) => String(r.id) === data.reservation_id),
        [reservationList, data.reservation_id],
    );

    const remainingBalance = selectedReservation ? selectedReservation.remaining_balance : 0;
    const pendingAmount = selectedReservation ? (selectedReservation.pending_amount ?? 0) : 0;
    const maxPermittedAmount = Math.max(0, remainingBalance - pendingAmount);

    const parsedAmount = parseFloat(data.amount) || 0;
    const isOverpaying = Boolean(selectedReservation && parsedAmount > maxPermittedAmount);
    const isFullyPaid = Boolean(selectedReservation && remainingBalance <= 0);
    const remainingAfterPayment = selectedReservation
        ? Math.max(0, remainingBalance - parsedAmount)
        : 0;

    // Auto-suggest verification toggle for online/transfer methods
    function handleMethodChange(newMethod: PaymentMethod) {
        setData((prev) => ({
            ...prev,
            payment_method: newMethod,
            requires_verification: verificationMethods.includes(newMethod),
        }));
    }

    function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
        setProofError(null);
        const file = e.target.files?.[0];
        if (!file) return;

        const maxBytes = maxProofKilobytes * 1024;
        if (file.size > maxBytes) {
            setProofError(`File exceeds maximum size of ${Math.round(maxProofKilobytes / 1024)} MB.`);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (!validTypes.includes(file.type)) {
            setProofError('Only JPG, PNG, WebP images or PDF documents are permitted.');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        setProofFile(file);
        setData('proof', file);
    }

    function removeProofFile() {
        setProofFile(null);
        setData('proof', null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (isOverpaying || !data.reservation_id || parsedAmount <= 0) return;

        post('/payments', {
            forceFormData: true,
            preserveScroll: true,
        });
    }

    return (
        <>
            <Head title="Record Payment — Grandview Hotel & Suites" />
            <PageShell narrow className="max-w-4xl space-y-6">
                {/* Header */}
                <Heading
                    eyebrow="FINANCIAL TRANSACTIONS"
                    title="Record Payment"
                    description="Allocate a settlement transaction to an active guest reservation."
                    actions={
                        <Button variant="outline" size="sm" asChild className="border-border/80 text-xs">
                            <Link href={index()}>
                                <ArrowLeft className="size-3.5 mr-1" />
                                Payments Ledger
                            </Link>
                        </Button>
                    }
                />

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* SECTION 1: RESERVATION SELECTION & CONTEXT */}
                    <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs space-y-5">
                        <div className="border-b border-border/60 pb-3">
                            <span className="text-[#8C6D27] dark:text-[#D8B56D] text-[10px] font-semibold tracking-wider uppercase">
                                STEP 1: FOLIO SELECTION
                            </span>
                            <h2 className="mt-0.5 font-serif text-xl font-bold text-foreground">
                                Select Reservation
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Search and select the guest stay this transaction belongs to.
                            </p>
                        </div>

                        {/* Search Bar for Reservation */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                                <Label htmlFor="res_search" className="text-muted-foreground">
                                    Quick Search Folio
                                </Label>
                                {isSearching && (
                                    <span className="flex items-center gap-1 font-mono text-[11px] text-[#8C6D27] dark:text-[#D8B56D] animate-pulse">
                                        <Loader2 className="size-3 animate-spin" />
                                        Searching records...
                                    </span>
                                )}
                            </div>
                            <div className="relative">
                                <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                                <Input
                                    id="res_search"
                                    placeholder="Search by guest name, reservation confirmation #, or room #..."
                                    value={reservationSearch}
                                    onChange={(e) => setReservationSearch(e.target.value)}
                                    className="h-10 pl-9.5 text-xs border-input bg-background text-foreground placeholder:text-muted-foreground"
                                />
                            </div>
                        </div>

                        {/* Reservation Select Dropdown */}
                        <div className="space-y-1.5">
                            <Label htmlFor={reservationSelectId} className="text-xs text-foreground">
                                Reservation Folio <span className="text-[#851638]">*</span>
                            </Label>
                            <select
                                id={reservationSelectId}
                                name="reservation_id"
                                required
                                value={data.reservation_id}
                                onChange={(e) => {
                                    setData('reservation_id', e.target.value);
                                    setData('amount', '');
                                }}
                                className="hms-select w-full h-11 border-input bg-background text-xs text-foreground"
                            >
                                <option value="">Select an active reservation...</option>
                                {reservationList.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.reservation_number} — {r.guest.first_name} {r.guest.last_name} (Room {r.room.room_number}) — Balance: {formatCurrency(r.remaining_balance)}
                                    </option>
                                ))}
                            </select>
                            <InputError message={errors.reservation_id} />
                        </div>

                        {/* Selected Reservation Context Card */}
                        {selectedReservation && (
                            <div className="rounded-lg border border-border/80 bg-muted/30 p-4 space-y-4">
                                <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4 border-b border-border/60 pb-3">
                                    <div>
                                        <span className="text-muted-foreground block text-[10px] uppercase">Guest Name</span>
                                        <span className="font-semibold text-foreground text-sm">
                                            {selectedReservation.guest.first_name} {selectedReservation.guest.last_name}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground block truncate">
                                            {selectedReservation.guest.phone || selectedReservation.guest.email || 'No contact'}
                                        </span>
                                    </div>

                                    <div>
                                        <span className="text-muted-foreground block text-[10px] uppercase">Room Assigned</span>
                                        <span className="font-semibold text-foreground text-sm">
                                            Room {selectedReservation.room.room_number}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground block capitalize">
                                            {selectedReservation.room.room_type}
                                        </span>
                                    </div>

                                    <div>
                                        <span className="text-muted-foreground block text-[10px] uppercase">Stay Dates</span>
                                        <span className="text-foreground block font-medium">
                                            {formatDate(selectedReservation.check_in_date)}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground block">
                                            to {formatDate(selectedReservation.check_out_date)}
                                        </span>
                                    </div>

                                    <div>
                                        <span className="text-muted-foreground block text-[10px] uppercase">Reservation Status</span>
                                        <span className="inline-block mt-0.5 rounded bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-foreground uppercase border border-border/60">
                                            {selectedReservation.status}
                                        </span>
                                    </div>
                                </div>

                                {/* Financial Balance Grid */}
                                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                                    <div className="rounded-md bg-card p-3 border border-border/60 shadow-2xs">
                                        <span className="text-muted-foreground text-[10px] uppercase block">Total Folio</span>
                                        <span className="font-serif text-base font-bold text-foreground tabular-nums">
                                            {formatCurrency(selectedReservation.total_amount)}
                                        </span>
                                    </div>

                                    <div className="rounded-md bg-card p-3 border border-border/60 shadow-2xs">
                                        <span className="text-muted-foreground text-[10px] uppercase block">Already Settled</span>
                                        <span className="font-serif text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                            {formatCurrency(selectedReservation.total_paid)}
                                        </span>
                                    </div>

                                    <div className="rounded-md bg-card p-3 border border-border/60 shadow-2xs">
                                        <span className="text-muted-foreground text-[10px] uppercase block">Remaining Balance</span>
                                        <span className="font-serif text-base font-bold text-[#8C6D27] dark:text-[#D8B56D] tabular-nums">
                                            {formatCurrency(remainingBalance)}
                                        </span>
                                    </div>

                                    <div className="rounded-md bg-card p-3 border border-border/60 shadow-2xs">
                                        <span className="text-muted-foreground text-[10px] uppercase block">After Payment</span>
                                        <span className={cn(
                                            'font-serif text-base font-bold tabular-nums',
                                            isOverpaying ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
                                        )}>
                                            {formatCurrency(remainingAfterPayment)}
                                        </span>
                                    </div>
                                </div>

                                {/* Outstanding helper controls */}
                                {remainingBalance > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setData('amount', String(maxPermittedAmount))}
                                                className="h-8 border-[#D8B56D]/40 text-[#8C6D27] dark:text-[#D8B56D] hover:bg-[#D8B56D]/10 text-xs"
                                            >
                                                Pay Full Remaining ({formatCurrency(maxPermittedAmount)})
                                            </Button>

                                            {maxPermittedAmount >= 1000 && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setData('amount', String(Math.round(maxPermittedAmount / 2)))}
                                                    className="h-8 text-xs text-muted-foreground hover:text-foreground hover:bg-muted"
                                                >
                                                    50% Deposit ({formatCurrency(Math.round(maxPermittedAmount / 2))})
                                                </Button>
                                            )}
                                        </div>

                                        {pendingAmount > 0 && (
                                            <span className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1 font-medium">
                                                <Clock className="size-3" />
                                                ₱{pendingAmount.toFixed(2)} is pending verification
                                            </span>
                                        )}
                                    </div>
                                )}

                                {isFullyPaid && (
                                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                                        <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                        <span>This reservation is already fully paid. No additional payments are required.</span>
                                    </div>
                                )}

                                {isOverpaying && (
                                    <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                                        <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                                        <div>
                                            <strong>Amount exceeds balance:</strong> Payment cannot exceed the permitted balance of {formatCurrency(maxPermittedAmount)}.
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* SECTION 2: PAYMENT TRANSACTION DETAILS */}
                    <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs space-y-5">
                        <div className="border-b border-border/60 pb-3">
                            <span className="text-brand-gold-text dark:text-[#D8B56D] text-[10px] font-semibold tracking-wider uppercase">
                                STEP 2: PAYMENT PARTICULARS
                            </span>
                            <h2 className="mt-0.5 font-serif text-xl font-bold text-foreground">
                                Payment Details
                            </h2>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                            {/* Payment Amount */}
                            <div className="space-y-1.5">
                                <Label htmlFor="amount" className="text-xs text-foreground font-medium">
                                    Amount to Record (₱) <span className="text-[#851638]">*</span>
                                </Label>
                                <div className="relative">
                                    <span className="absolute left-3.5 top-3 text-sm font-serif text-muted-foreground">₱</span>
                                    <Input
                                        id="amount"
                                        name="amount"
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        max={maxPermittedAmount > 0 ? maxPermittedAmount : undefined}
                                        required
                                        placeholder="0.00"
                                        value={data.amount}
                                        onChange={(e) => setData('amount', e.target.value)}
                                        className={cn(
                                            'h-11 pl-8 text-sm font-serif tabular-nums border-input bg-background text-foreground',
                                            isOverpaying && 'border-rose-500 focus-visible:ring-rose-500/50'
                                        )}
                                    />
                                </div>
                                <InputError message={errors.amount} />
                            </div>

                            {/* Payment Method */}
                            <div className="space-y-1.5">
                                <Label htmlFor={methodSelectId} className="text-xs text-foreground font-medium">
                                    Payment Method <span className="text-[#851638]">*</span>
                                </Label>
                                <select
                                    id={methodSelectId}
                                    name="payment_method"
                                    required
                                    value={data.payment_method}
                                    onChange={(e) => handleMethodChange(e.target.value as PaymentMethod)}
                                    className="hms-select w-full h-11 border-input bg-background text-xs text-foreground"
                                >
                                    {methods.map((m) => (
                                        <option key={m.value} value={m.value}>
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                                <InputError message={errors.payment_method} />
                            </div>

                            {/* Payment Date */}
                            <div className="space-y-1.5">
                                <Label htmlFor="payment_date" className="text-xs text-foreground font-medium">
                                    Payment Date <span className="text-[#851638]">*</span>
                                </Label>
                                <Input
                                    id="payment_date"
                                    name="payment_date"
                                    type="date"
                                    required
                                    max={defaultPaymentDate}
                                    value={data.payment_date}
                                    onChange={(e) => setData('payment_date', e.target.value)}
                                    className="h-11 text-xs border-input bg-background text-foreground"
                                />
                                <InputError message={errors.payment_date} />
                            </div>

                            {/* Transaction Reference Number */}
                            <div className="space-y-1.5">
                                <Label htmlFor="reference_number" className="text-xs text-foreground font-medium flex items-center justify-between">
                                    <span>Transaction / Reference Number</span>
                                    {data.requires_verification && (
                                        <span className="text-brand-gold-text dark:text-[#D8B56D] text-[10px] font-semibold">REQUIRED FOR QUEUE</span>
                                    )}
                                </Label>
                                <Input
                                    id="reference_number"
                                    name="reference_number"
                                    required={data.requires_verification}
                                    placeholder="e.g. TXN-789456 or Bank Reference #"
                                    value={data.reference_number}
                                    onChange={(e) => setData('reference_number', e.target.value)}
                                    className="h-11 text-xs border-input bg-background text-foreground font-mono"
                                />
                                <InputError message={errors.reference_number} />
                            </div>
                        </div>

                        {/* Verification Workflow Checkbox */}
                        <div className="rounded-lg border border-border/80 bg-muted/30 p-4 space-y-2">
                            <label className="flex items-start gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.requires_verification}
                                    onChange={(e) => setData('requires_verification', e.target.checked)}
                                    className="size-4.5 rounded border-input bg-background text-[#851638] focus:ring-[#851638] mt-0.5"
                                />
                                <div className="space-y-0.5">
                                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                        <ShieldCheck className="size-4 text-brand-gold-text dark:text-[#D8B56D]" />
                                        Route to Finance Verification Queue
                                    </span>
                                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                                        Check this if the transaction requires reconciliation (e.g. wire transfer receipt, mobile GCash confirmation).
                                        The payment will be set to <em>Pending Verification</em> until approved by Finance or Super Admin.
                                    </p>
                                </div>
                            </label>
                            <InputError message={errors.requires_verification} />
                        </div>

                        {/* Proof of Payment Attachment */}
                        <div className="space-y-2">
                            <Label htmlFor="proof_upload" className="text-xs text-foreground font-medium block">
                                Proof of Payment Attachment (Optional)
                            </Label>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                                <input
                                    ref={fileInputRef}
                                    id="proof_upload"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="h-10 text-xs border-border/80 hover:border-[#D8B56D] bg-background text-foreground"
                                >
                                    <Upload className="size-3.5 mr-1.5 text-brand-gold-text dark:text-[#D8B56D]" />
                                    {proofFile ? 'Replace Document' : 'Attach File (JPG, PNG, PDF)'}
                                </Button>

                                {proofFile && (
                                    <div className="flex items-center gap-2 rounded-md bg-muted/50 px-3 py-1.5 border border-border/60 text-xs text-foreground">
                                        <Paperclip className="size-3.5 text-brand-gold-text dark:text-[#D8B56D]" />
                                        <span className="font-mono truncate max-w-xs">{proofFile.name}</span>
                                        <span className="text-muted-foreground text-[10px]">
                                            ({Math.round(proofFile.size / 1024)} KB)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={removeProofFile}
                                            className="text-muted-foreground hover:text-rose-400 transition ml-1"
                                            title="Remove attachment"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    </div>
                                )}
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                                Upload deposit slips, transfer confirmation receipts, or bank statements up to 5 MB.
                            </p>
                            {proofError && <p className="text-xs text-rose-400">{proofError}</p>}
                            <InputError message={errors.proof} />
                        </div>

                        {/* Notes */}
                        <div className="space-y-1.5">
                            <Label htmlFor="notes" className="text-xs text-foreground font-medium">
                                Internal Notes & Remarks (Optional)
                            </Label>
                            <Textarea
                                id="notes"
                                name="notes"
                                rows={3}
                                placeholder="Add cashier memo, check number, or reason for partial settlement..."
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                className="border-input bg-background text-xs text-foreground"
                            />
                            <InputError message={errors.notes} />
                        </div>

                        {/* Submit Action Bar */}
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border/60 pt-5">
                            <p className="text-[11px] text-muted-foreground">
                                All recorded payments are permanently audited and tracked in the hotel ledger.
                            </p>

                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    type="button"
                                    asChild
                                    className="border-border/80 text-xs w-full sm:w-auto"
                                >
                                    <Link href={index()}>Cancel</Link>
                                </Button>

                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={processing || isOverpaying || !data.reservation_id || parsedAmount <= 0}
                                    className="bg-[#851638] text-white hover:bg-[#6c122e] text-xs font-semibold px-5 w-full sm:w-auto"
                                >
                                    {processing ? (
                                        <>
                                            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                            Recording Settlement...
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 className="mr-1.5 size-3.5" />
                                            {data.requires_verification ? 'Queue for Verification' : 'Confirm & Record Payment'}
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>
                    </div>
                </form>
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
