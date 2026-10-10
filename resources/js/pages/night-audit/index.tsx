import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    ChevronRight,
    Clock,
    Moon,
    Plus,
    XCircle,
} from 'lucide-react';
import {
    create as createAudit,
    index as nightAuditIndex,
    show as showAudit,
} from '@/actions/App/Http/Controllers/NightAuditController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { NightAudit, NightAuditSummary, PaginatedData } from '@/types';

type Props = {
    audits: PaginatedData<NightAudit>;
    lastAuditDate: string | null;
    nextAuditDate: string;
    canRunAudit: boolean;
};

function formatDate(dateStr?: string | null) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatCurrency(val: string | number) {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function StatusBadge({ status }: { status: string }) {
    if (status === 'completed') {
        return (
            <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
                <CheckCircle2 className="size-3" />
                Completed
            </Badge>
        );
    }
    if (status === 'failed') {
        return (
            <Badge className="gap-1 bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">
                <XCircle className="size-3" />
                Failed
            </Badge>
        );
    }
    return (
        <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
            <Clock className="size-3" />
            Pending
        </Badge>
    );
}

export default function NightAuditIndex({ audits, lastAuditDate, nextAuditDate, canRunAudit }: Props) {
    const hasGap = lastAuditDate !== null && lastAuditDate < nextAuditDate;
    const isTodayPending = nextAuditDate === new Date().toISOString().slice(0, 10);

    return (
        <>
            <Head title="Night Audit — Grandview Hotel & Suites" />
            <PageShell className="space-y-6 max-w-5xl">
                <Heading
                    eyebrow="End-of-Day Processing"
                    title="Night Audit"
                    description="Daily operational close: records a point-in-time snapshot of arrivals, departures, room status, and revenue for each business date."
                    actions={
                        canRunAudit ? (
                            <Button size="sm" asChild>
                                <Link href={createAudit.url()} className="gap-1.5">
                                    <Plus className="size-3.5" />
                                    Run Night Audit
                                </Link>
                            </Button>
                        ) : null
                    }
                />

                {/* Status strip */}
                <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Last Audit Completed</p>
                        <p className="mt-1.5 text-lg font-semibold font-serif text-foreground">
                            {lastAuditDate ? formatDate(lastAuditDate) : 'Never run'}
                        </p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Next Audit Date</p>
                        <p className="mt-1.5 text-lg font-semibold font-serif text-foreground">
                            {formatDate(nextAuditDate)}
                        </p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Audits</p>
                        <p className="mt-1.5 text-lg font-semibold font-serif text-foreground">
                            {audits.total}
                        </p>
                    </div>
                </div>

                {/* Alert banners */}
                {hasGap && (
                    <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                        <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                        <div>
                            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Audit Gap Detected</p>
                            <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-400">
                                The next pending audit date is <strong>{formatDate(nextAuditDate)}</strong>. Run the night audit to keep records current.
                            </p>
                        </div>
                    </div>
                )}

                {/* Audit history table */}
                <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                    <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-5 py-3">
                        <Moon className="size-4 text-brand-burgundy dark:text-brand-gold" />
                        <span className="text-sm font-semibold text-foreground">Audit History</span>
                        <span className="ml-auto text-xs text-muted-foreground">{audits.total} records</span>
                    </div>

                    {audits.data.length === 0 ? (
                        <div className="flex flex-col items-center gap-3 py-16 text-center">
                            <Moon className="size-10 text-muted-foreground/30" />
                            <p className="text-sm font-medium text-muted-foreground">No night audits have been run yet.</p>
                            {canRunAudit && (
                                <Button size="sm" asChild>
                                    <Link href={createAudit.url()} className="gap-1.5">
                                        <Plus className="size-3.5" />
                                        Run First Audit
                                    </Link>
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="divide-y divide-border">
                            {audits.data.map((audit) => (
                                <Link
                                    key={audit.id}
                                    href={showAudit.url(audit)}
                                    className="flex items-center gap-4 px-5 py-4 hover:bg-muted/40 transition-colors group"
                                >
                                    {/* Date */}
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <div className="size-9 rounded-lg bg-brand-burgundy/10 dark:bg-brand-gold/10 flex items-center justify-center shrink-0">
                                            <Calendar className="size-4 text-brand-burgundy dark:text-brand-gold" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-foreground truncate">
                                                {formatDate(audit.audit_date)}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {audit.run_by?.name ? `Run by ${audit.run_by.name}` : 'System run'}
                                                {audit.completed_at && (
                                                    <> · {new Date(audit.completed_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</>
                                                )}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Operational stats */}
                                    <div className="hidden sm:flex items-center gap-5 text-xs text-muted-foreground shrink-0">
                                        <span>
                                            <span className="font-semibold text-foreground">{audit.arrivals_checked_in}</span>/{audit.arrivals_total} arrivals
                                        </span>
                                        <span>
                                            <span className="font-semibold text-foreground">{audit.departures_checked_out}</span>/{audit.departures_total} departures
                                        </span>
                                        <span>
                                            <span className="font-semibold text-foreground">{audit.in_house_total}</span> in-house
                                        </span>
                                        <span className="hidden lg:block">
                                            <span className="font-semibold text-foreground">{formatCurrency(audit.total_revenue)}</span>
                                        </span>
                                    </div>

                                    {/* Status */}
                                    <StatusBadge status={audit.status} />

                                    <ChevronRight className="size-4 text-muted-foreground/50 group-hover:text-muted-foreground transition-colors shrink-0" />
                                </Link>
                            ))}
                        </div>
                    )}

                    {/* Pagination */}
                    {audits.last_page > 1 && (
                        <div className="flex items-center justify-between border-t border-border bg-muted/20 px-5 py-3">
                            <p className="text-xs text-muted-foreground">
                                Showing {audits.from}–{audits.to} of {audits.total}
                            </p>
                            <div className="flex items-center gap-2">
                                {audits.prev_page_url && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={audits.prev_page_url}>Previous</Link>
                                    </Button>
                                )}
                                {audits.next_page_url && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={audits.next_page_url}>Next</Link>
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </PageShell>
        </>
    );
}
