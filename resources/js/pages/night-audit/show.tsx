import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    BedDouble,
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    DollarSign,
    LogIn,
    LogOut,
    Moon,
    Users,
    Wallet,
    XCircle,
} from 'lucide-react';
import {
    index as nightAuditIndex,
    show as showAudit,
} from '@/actions/App/Http/Controllers/NightAuditController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { NightAudit, NightAuditSummary } from '@/types';

type Props = {
    audit: NightAudit;
    previousAudit: NightAuditSummary | null;
    nextAudit: NightAuditSummary | null;
};

function formatDate(dateStr?: string | null, opts?: Intl.DateTimeFormatOptions) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', opts ?? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function formatDateShort(dateStr?: string | null) {
    return formatDate(dateStr, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatCurrency(val: string | number | null | undefined) {
    const num = typeof val === 'string' ? parseFloat(val) : (val ?? 0);
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatTime(dateStr?: string | null) {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function StatusBadge({ status }: { status: string }) {
    if (status === 'completed') {
        return (
            <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
                <CheckCircle2 className="size-3.5" />
                Completed
            </Badge>
        );
    }
    if (status === 'failed') {
        return (
            <Badge className="gap-1 bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">
                <XCircle className="size-3.5" />
                Failed
            </Badge>
        );
    }
    return (
        <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
            <Clock className="size-3.5" />
            Pending
        </Badge>
    );
}

function MetricRow({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
    return (
        <div className="flex items-center justify-between py-2.5 border-b border-border last:border-0">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className={`text-sm font-semibold ${highlight ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
                {value}
            </span>
        </div>
    );
}

export default function NightAuditShow({ audit, previousAudit, nextAudit }: Props) {
    const hasOverstays = audit.overstays_count > 0;
    const hasPendingDepartures = audit.departures_pending > 0;
    const hasNoShows = audit.arrivals_no_show > 0;

    const totalRevNum = typeof audit.total_revenue === 'string' ? parseFloat(audit.total_revenue) : audit.total_revenue;
    const paymentsNum = typeof audit.payments_collected === 'string' ? parseFloat(audit.payments_collected) : audit.payments_collected;
    const outstandingNum = typeof audit.outstanding_balances === 'string' ? parseFloat(audit.outstanding_balances) : audit.outstanding_balances;

    return (
        <>
            <Head title={`Night Audit — ${audit.audit_date} — Grandview Hotel & Suites`} />
            <PageShell className="space-y-6 max-w-4xl">
                {/* Back navigation */}
                <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" asChild>
                        <Link href={nightAuditIndex.url()} className="gap-1.5 text-muted-foreground">
                            <ChevronLeft className="size-4" />
                            Night Audit History
                        </Link>
                    </Button>
                </div>

                <Heading
                    eyebrow={`Night Audit · ${audit.run_by?.name ? `Run by ${audit.run_by.name}` : 'System'} · ${formatTime(audit.completed_at)}`}
                    title={formatDate(audit.audit_date)}
                    description={`End-of-day operational snapshot for ${formatDate(audit.audit_date)}.`}
                    actions={<StatusBadge status={audit.status} />}
                />

                {/* Exception banners */}
                {(hasOverstays || hasPendingDepartures || hasNoShows) && (
                    <div className="space-y-2">
                        {hasOverstays && (
                            <div className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                                <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                <p className="text-sm text-amber-800 dark:text-amber-300">
                                    <strong>{audit.overstays_count}</strong> overstay{audit.overstays_count !== 1 ? 's' : ''} recorded — guests who have not checked out past their departure date.
                                </p>
                            </div>
                        )}
                        {hasPendingDepartures && (
                            <div className="flex items-center gap-3 rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-3">
                                <LogOut className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                <p className="text-sm text-blue-800 dark:text-blue-300">
                                    <strong>{audit.departures_pending}</strong> departure{audit.departures_pending !== 1 ? 's' : ''} still pending — guests who did not check out by end of day.
                                </p>
                            </div>
                        )}
                        {hasNoShows && (
                            <div className="flex items-center gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3">
                                <XCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                <p className="text-sm text-rose-800 dark:text-rose-300">
                                    <strong>{audit.arrivals_no_show}</strong> no-show{audit.arrivals_no_show !== 1 ? 's' : ''} recorded for this date.
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* Main stats grid */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Arrivals */}
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Arrivals</span>
                            <LogIn className="size-4 text-brand-burgundy dark:text-brand-gold" />
                        </div>
                        <div>
                            <span className="text-2xl font-bold font-serif text-foreground">{audit.arrivals_checked_in}</span>
                            <span className="text-xs text-muted-foreground ml-1.5">of {audit.arrivals_total} checked in</span>
                        </div>
                        <div className="text-xs space-y-1 border-t border-border pt-2">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Checked In</span>
                                <span className="font-semibold text-foreground">{audit.arrivals_checked_in}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">No-Shows</span>
                                <span className={`font-semibold ${audit.arrivals_no_show > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'}`}>{audit.arrivals_no_show}</span>
                            </div>
                        </div>
                    </div>

                    {/* Departures */}
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Departures</span>
                            <LogOut className="size-4 text-brand-burgundy dark:text-brand-gold" />
                        </div>
                        <div>
                            <span className="text-2xl font-bold font-serif text-foreground">{audit.departures_checked_out}</span>
                            <span className="text-xs text-muted-foreground ml-1.5">of {audit.departures_total} checked out</span>
                        </div>
                        <div className="text-xs space-y-1 border-t border-border pt-2">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Checked Out</span>
                                <span className="font-semibold text-foreground">{audit.departures_checked_out}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Pending</span>
                                <span className={`font-semibold ${audit.departures_pending > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>{audit.departures_pending}</span>
                            </div>
                        </div>
                    </div>

                    {/* In-House */}
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">In-House</span>
                            <Users className="size-4 text-brand-burgundy dark:text-brand-gold" />
                        </div>
                        <div>
                            <span className="text-2xl font-bold font-serif text-foreground">{audit.in_house_total}</span>
                            <span className="text-xs text-muted-foreground ml-1.5">guests</span>
                        </div>
                        <div className="text-xs space-y-1 border-t border-border pt-2">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Overstays</span>
                                <span className={`font-semibold ${audit.overstays_count > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>{audit.overstays_count}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Rooms Occupied</span>
                                <span className="font-semibold text-foreground">{audit.rooms_occupied}</span>
                            </div>
                        </div>
                    </div>

                    {/* Revenue */}
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Revenue</span>
                            <DollarSign className="size-4 text-brand-burgundy dark:text-brand-gold" />
                        </div>
                        <div>
                            <span className="text-lg font-bold font-serif text-foreground">{formatCurrency(audit.total_revenue)}</span>
                        </div>
                        <div className="text-xs space-y-1 border-t border-border pt-2">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Collected</span>
                                <span className="font-semibold text-foreground">{formatCurrency(audit.payments_collected)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Outstanding</span>
                                <span className={`font-semibold ${outstandingNum > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
                                    {formatCurrency(audit.outstanding_balances)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Detailed breakdown */}
                <div className="grid gap-4 sm:grid-cols-2">
                    {/* Room Status */}
                    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
                            <BedDouble className="size-4 text-brand-burgundy dark:text-brand-gold" />
                            <span className="text-sm font-semibold text-foreground">Physical Room Status</span>
                        </div>
                        <div className="px-4 py-1 divide-y divide-border">
                            <MetricRow label="Occupied" value={audit.rooms_occupied} />
                            <MetricRow label="Available" value={audit.rooms_available} />
                            <MetricRow label="Cleaning" value={audit.rooms_cleaning} />
                            <MetricRow label="Maintenance" value={audit.rooms_maintenance} highlight={audit.rooms_maintenance > 0} />
                        </div>
                    </div>

                    {/* Revenue Breakdown */}
                    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
                            <Wallet className="size-4 text-brand-burgundy dark:text-brand-gold" />
                            <span className="text-sm font-semibold text-foreground">Revenue Snapshot</span>
                        </div>
                        <div className="px-4 py-1 divide-y divide-border">
                            <MetricRow label="Accommodation Revenue" value={formatCurrency(audit.accommodation_revenue)} />
                            <MetricRow label="Incidental Revenue" value={formatCurrency(audit.incidental_revenue)} />
                            <MetricRow label="Total Revenue" value={formatCurrency(audit.total_revenue)} />
                            <MetricRow label="Payments Collected" value={formatCurrency(audit.payments_collected)} />
                            <MetricRow label="Outstanding Balances" value={formatCurrency(audit.outstanding_balances)} highlight={outstandingNum > 0} />
                        </div>
                    </div>
                </div>

                {/* Notes */}
                {audit.notes && (
                    <div className="rounded-xl border border-border bg-card p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Operator Notes</p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">{audit.notes}</p>
                    </div>
                )}

                {/* Audit metadata */}
                <div className="text-xs text-muted-foreground flex flex-wrap gap-x-5 gap-y-1">
                    <span>Audit date: <strong className="text-foreground">{formatDate(audit.audit_date)}</strong></span>
                    {audit.run_by && <span>Run by: <strong className="text-foreground">{audit.run_by.name}</strong></span>}
                    {audit.completed_at && <span>Completed at: <strong className="text-foreground">{new Date(audit.completed_at).toLocaleString()}</strong></span>}
                </div>

                {/* Previous / Next navigation */}
                {(previousAudit || nextAudit) && (
                    <div className="flex items-center justify-between border-t border-border pt-4">
                        {previousAudit ? (
                            <Button variant="outline" size="sm" asChild>
                                <Link href={showAudit.url(previousAudit)} className="gap-1.5">
                                    <ChevronLeft className="size-4" />
                                    {formatDateShort(previousAudit.audit_date)}
                                </Link>
                            </Button>
                        ) : <div />}
                        {nextAudit ? (
                            <Button variant="outline" size="sm" asChild>
                                <Link href={showAudit.url(nextAudit)} className="gap-1.5">
                                    {formatDateShort(nextAudit.audit_date)}
                                    <ChevronRight className="size-4" />
                                </Link>
                            </Button>
                        ) : <div />}
                    </div>
                )}
            </PageShell>
        </>
    );
}
