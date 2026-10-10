import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import {
    index as paymentsIndex,
    show as paymentShow,
} from '@/actions/App/Http/Controllers/PaymentController';
import PaymentStatusBadge from '@/components/payment-status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';
import type { Payment } from '@/types';

type DashboardRecentPaymentsProps = {
    payments: Payment[];
};

const formatMethod = (method: string) =>
    method.replace('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export function DashboardRecentPayments({ payments }: DashboardRecentPaymentsProps) {
    return (
        <section aria-label="Recent Payments" className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-border pb-3">
                <div>
                    <p className="text-brand-burgundy dark:text-rose-400 text-[10px] font-semibold tracking-[0.2em] uppercase">
                        Financial Records
                    </p>
                    <h2 className="text-foreground font-serif text-2xl font-medium tracking-tight">
                        Recent Transactions
                    </h2>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="text-muted-foreground hover:text-brand-burgundy dark:hover:text-rose-400 h-auto p-0 text-xs"
                >
                    <Link href={paymentsIndex.url()}>
                        View all payments
                        <ArrowUpRight className="ml-1 size-3.5" aria-hidden="true" />
                    </Link>
                </Button>
            </div>

            {payments.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-12 text-center text-xs text-muted-foreground shadow-2xs">
                    No payments recorded yet.
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Receipt #</th>
                                    <th className="px-4 py-3">Guest Details</th>
                                    <th className="px-4 py-3">Method</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Settled Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {payments.map((payment) => (
                                    <tr key={payment.id} className="hover:bg-muted/20 transition-colors">
                                        <td className="px-4 py-3 font-mono font-medium">
                                            <Link
                                                href={paymentShow.url(payment.id)}
                                                className="text-brand-burgundy dark:text-rose-400 hover:underline"
                                            >
                                                {payment.payment_number}
                                            </Link>
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-foreground">
                                            {payment.reservation?.guest
                                                ? `${payment.reservation.guest.first_name} ${payment.reservation.guest.last_name}`
                                                : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {formatMethod(payment.payment_method)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <PaymentStatusBadge status={payment.status} />
                                        </td>
                                        <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">
                                            {formatCurrency(payment.amount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </section>
    );
}
