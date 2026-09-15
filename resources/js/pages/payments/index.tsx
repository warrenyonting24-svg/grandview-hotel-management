import { Head, Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import PaymentController, {
    create,
    index,
    show,
} from '@/actions/App/Http/Controllers/PaymentController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import PaymentStatusBadge from '@/components/payment-status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Payment, PaymentFilters, PaymentMethod, PaymentStatus } from '@/types';

type Props = {
    payments: PaginatedPayments;
    filters: PaymentFilters;
    methods: PaymentMethod[];
    statuses: PaymentStatus[];
};

type PaginatedPayments = {
    data: Payment[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    total: number;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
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

export default function PaymentsIndex({
    payments,
    filters,
    methods,
    statuses,
}: Props) {
    const [isSearching, setIsSearching] = useState(false);
    const [search, setSearch] = useState(filters.search ?? '');
    const [paymentMethod, setPaymentMethod] = useState(filters.payment_method ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [paymentDate, setPaymentDate] = useState(filters.payment_date ?? '');

    function applyFilters(
        newSearch = search,
        newMethod = paymentMethod,
        newStatus = status,
        newDate = paymentDate,
    ) {
        setIsSearching(true);

        const query: Record<string, string> = {};
        if (newSearch) query.search = newSearch;
        if (newMethod) query.payment_method = newMethod;
        if (newStatus) query.status = newStatus;
        if (newDate) query.payment_date = newDate;

        router.get(index.url({ query }), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    function clearFilters() {
        setSearch('');
        setPaymentMethod('');
        setStatus('');
        setPaymentDate('');
        setIsSearching(true);
        router.get(index.url(), {}, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsSearching(false),
        });
    }

    const hasActiveFilters = Boolean(search || paymentMethod || status || paymentDate);

    return (
        <>
            <Head title="Payments" />
            <PageShell>
                    <Heading
                        eyebrow="Finance"
                        title="Payments"
                        description="Reservation settlements, payment records, and outstanding balances."
                        actions={
                            <Button asChild>
                                <Link href={create()}>
                                    <Plus />
                                    Record Payment
                                </Link>
                            </Button>
                        }
                    />

                {/* Filters */}
                <form
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)] md:flex-row md:items-center"
                    onSubmit={(e) => {
                        e.preventDefault();
                        applyFilters();
                    }}
                >
                    <div className="relative min-w-0 flex-1">
                        <span className="sr-only">Search payment number or guest name</span>
                        <Search className="text-muted-foreground absolute top-3 left-3.5 size-4" />
                        <Input
                            name="search"
                            className="pl-10"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search payments..."
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            value={paymentMethod}
                            onChange={(e) => {
                                setPaymentMethod(e.target.value);
                                applyFilters(search, e.target.value, status, paymentDate);
                            }}
                            className="hms-select md:w-40"
                            aria-label="Filter payment method"
                        >
                            <option value="">All methods</option>
                            {methods.map((m) => (
                                <option key={m} value={m}>
                                    {formatMethod(m)}
                                </option>
                            ))}
                        </select>

                        <select
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters(search, paymentMethod, e.target.value, paymentDate);
                            }}
                            className="hms-select md:w-40"
                            aria-label="Filter payment status"
                        >
                            <option value="">All statuses</option>
                            {statuses.map((s) => (
                                <option key={s} value={s}>
                                    {s.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                                </option>
                            ))}
                        </select>

                        <Input
                            type="date"
                            value={paymentDate}
                            onChange={(e) => {
                                setPaymentDate(e.target.value);
                                applyFilters(search, paymentMethod, status, e.target.value);
                            }}
                            className="h-9 w-40 text-sm"
                            aria-label="Filter payment date"
                        />

                        <Button type="submit" variant="outline" size="sm">
                            Search
                        </Button>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={clearFilters}
                                className="text-muted-foreground"
                            >
                                <X className="size-4" />
                                Clear
                            </Button>
                        )}
                    </div>
                </form>

                {/* Payments Table */}
                <div>
                    {isSearching ? (
                        <div className="flex min-h-48 flex-col justify-center gap-3 border-y border-border bg-card px-6 py-10" aria-hidden="true">
                            <div className="h-3 w-1/3 bg-muted" />
                            <div className="h-3 w-1/2 bg-muted" />
                            <div className="h-3 w-2/5 bg-muted" />
                        </div>
                    ) : payments.data.length === 0 ? (
                        <div className="flex min-h-48 flex-col items-center justify-center border-y border-border bg-card px-6 py-12 text-center">
                            <p className="font-serif text-xl text-foreground">No payments found</p>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Record a payment or try changing your filters.
                            </p>
                        </div>
                    ) : (
                        <>
                        <div className="hidden overflow-x-auto rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)] md:block">
                            <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                                <thead>
                                    <tr className="border-b border-border bg-brand-ivory-deep/70 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
                                        <th className="px-4 py-3 font-medium">Payment</th>
                                        <th className="px-4 py-3 font-medium">Guest</th>
                                        <th className="px-4 py-3 font-medium">Reservation</th>
                                        <th className="px-4 py-3 font-medium">Amount</th>
                                        <th className="hidden px-4 py-3 font-medium md:table-cell">Method</th>
                                        <th className="hidden px-4 py-3 font-medium md:table-cell">Date</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-border divide-y">
                                    {payments.data.map((payment) => (
                                        <tr key={payment.id} className="transition-colors hover:bg-brand-ivory-deep/35">
                                            <td className="px-4 py-4 font-mono font-medium">
                                                <Link
                                                    href={show(payment)}
                                                    className="font-medium text-brand-burgundy hover:underline"
                                                >
                                                    {payment.payment_number}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-4">
                                                {payment.reservation?.guest ? (
                                                    <span className="font-medium">
                                                        {payment.reservation.guest.first_name} {payment.reservation.guest.last_name}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted-foreground">—</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 font-mono text-muted-foreground">
                                                {payment.reservation?.reservation_number ?? '—'}
                                            </td>
                                            <td className="px-4 py-4 font-serif text-lg font-medium tabular-nums text-foreground">
                                                {formatCurrency(payment.amount)}
                                            </td>
                                            <td className="hidden px-4 py-4 md:table-cell">
                                                {formatMethod(payment.payment_method)}
                                            </td>
                                            <td className="hidden px-4 py-4 text-muted-foreground md:table-cell">
                                                {formatDate(payment.payment_date)}
                                            </td>
                                            <td className="px-4 py-4">
                                                <PaymentStatusBadge status={payment.status} />
                                            </td>
                                            <td className="px-4 py-4 text-right">
                                                <Button variant="outline" size="sm" asChild>
                                                    <Link href={show(payment)}>View</Link>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="grid gap-3 md:hidden">
                            {payments.data.map((payment) => (
                                <article key={payment.id} className="rounded-lg border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                                    <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                                        <div>
                                            <Link href={show(payment)} className="font-mono text-sm font-semibold text-brand-burgundy hover:underline">
                                                {payment.payment_number}
                                            </Link>
                                            <p className="mt-1 font-medium text-foreground">
                                                {payment.reservation?.guest ? `${payment.reservation.guest.first_name} ${payment.reservation.guest.last_name}` : 'Guest unavailable'}
                                            </p>
                                        </div>
                                        <PaymentStatusBadge status={payment.status} />
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-4 py-4 text-sm">
                                        <div><p className="text-xs text-muted-foreground">Reservation</p><p className="mt-1 font-mono font-medium">{payment.reservation?.reservation_number ?? '—'}</p></div>
                                        <div><p className="text-xs text-muted-foreground">Amount</p><p className="mt-1 font-serif text-xl font-medium tabular-nums">{formatCurrency(payment.amount)}</p></div>
                                        <div><p className="text-xs text-muted-foreground">Method</p><p className="mt-1 font-medium">{formatMethod(payment.payment_method)}</p></div>
                                        <div><p className="text-xs text-muted-foreground">Payment date</p><p className="mt-1 font-medium">{formatDate(payment.payment_date)}</p></div>
                                    </div>
                                    <div className="border-t border-border pt-3"><Button variant="outline" size="sm" asChild><Link href={show(payment)}>View payment</Link></Button></div>
                                </article>
                            ))}
                        </div>
                        </>
                    )}
                </div>

                {/* Pagination */}
                {payments.last_page > 1 && (
                    <div className="flex items-center justify-between gap-4 text-sm">
                        <span className="text-muted-foreground">
                            Showing page {payments.current_page} of {payments.last_page}
                        </span>
                        <div className="flex items-center gap-2">
                            {payments.links.map((link, idx) =>
                                idx === 0 || idx === payments.links.length - 1 ? (
                                    link.url && (
                                        <Button
                                            key={link.label}
                                            variant="outline"
                                            size="icon"
                                            asChild
                                        >
                                            <Link
                                                href={link.url}
                                                aria-label={idx === 0 ? 'Previous page' : 'Next page'}
                                            >
                                                {idx === 0 ? <ChevronLeft /> : <ChevronRight />}
                                            </Link>
                                        </Button>
                                    )
                                ) : null,
                            )}
                        </div>
                    </div>
                )}
            </PageShell>
        </>
    );
}

PaymentsIndex.layout = {
    breadcrumbs: [{ title: 'Payments', href: PaymentController.index() }],
};
