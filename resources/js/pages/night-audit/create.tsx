import { Head, Link, useForm } from '@inertiajs/react';
import { AlertTriangle, Calendar, CheckCircle2, Info, Moon } from 'lucide-react';
import { create as createAudit, index as nightAuditIndex, store as storeAudit } from '@/actions/App/Http/Controllers/NightAuditController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Props = {
    suggestedDate: string;
    alreadyRun: boolean;
};

function formatDate(dateStr: string) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export default function NightAuditCreate({ suggestedDate, alreadyRun }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        audit_date: suggestedDate,
        notes: '',
    });

    const today = new Date().toISOString().slice(0, 10);

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        post(storeAudit.url());
    }

    return (
        <>
            <Head title="Run Night Audit — Grandview Hotel & Suites" />
            <PageShell className="space-y-6 max-w-2xl">
                <Heading
                    eyebrow="Night Audit"
                    title="Run Night Audit"
                    description="Record the end-of-day operational snapshot for a business date."
                />

                {/* What night audit does */}
                <div className="rounded-xl border border-border bg-muted/30 p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Info className="size-4 text-brand-burgundy dark:text-brand-gold" />
                        What the Night Audit Records
                    </div>
                    <ul className="space-y-1.5 text-sm text-muted-foreground">
                        <li className="flex items-start gap-2">
                            <CheckCircle2 className="size-3.5 shrink-0 mt-0.5 text-emerald-500" />
                            Arrivals: total scheduled, checked-in, and no-shows
                        </li>
                        <li className="flex items-start gap-2">
                            <CheckCircle2 className="size-3.5 shrink-0 mt-0.5 text-emerald-500" />
                            Departures: total scheduled, checked-out, and still pending
                        </li>
                        <li className="flex items-start gap-2">
                            <CheckCircle2 className="size-3.5 shrink-0 mt-0.5 text-emerald-500" />
                            In-house guest count and any overstays
                        </li>
                        <li className="flex items-start gap-2">
                            <CheckCircle2 className="size-3.5 shrink-0 mt-0.5 text-emerald-500" />
                            Physical room status snapshot (occupied / available / cleaning / maintenance)
                        </li>
                        <li className="flex items-start gap-2">
                            <CheckCircle2 className="size-3.5 shrink-0 mt-0.5 text-emerald-500" />
                            Revenue snapshot: accommodation, incidentals, payments collected, outstanding balances
                        </li>
                    </ul>
                    <p className="text-xs text-muted-foreground border-t border-border pt-3 mt-3">
                        The audit does <strong>not</strong> modify existing folio charges, payments, or room statuses — it is a read-only operational snapshot.
                        Only one audit can be run per business date.
                    </p>
                </div>

                {alreadyRun && (
                    <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                        <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                        <p className="text-sm text-amber-800 dark:text-amber-300">
                            An audit has already been completed for <strong>{formatDate(suggestedDate)}</strong>. Select a different date.
                        </p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-5">
                        {/* Audit Date */}
                        <div className="space-y-1.5">
                            <Label htmlFor="audit_date" className="flex items-center gap-1.5">
                                <Calendar className="size-3.5" />
                                Audit Date
                                <span className="text-rose-500">*</span>
                            </Label>
                            <Input
                                id="audit_date"
                                type="date"
                                max={today}
                                value={data.audit_date}
                                onChange={(e) => setData('audit_date', e.target.value)}
                                required
                                className="max-w-xs"
                            />
                            {data.audit_date && (
                                <p className="text-xs text-muted-foreground">
                                    {formatDate(data.audit_date)}
                                </p>
                            )}
                            {errors.audit_date && (
                                <p className="text-xs text-rose-500">{errors.audit_date}</p>
                            )}
                        </div>

                        {/* Notes */}
                        <div className="space-y-1.5">
                            <Label htmlFor="audit_notes">
                                Operator Notes <span className="text-muted-foreground font-normal">(optional)</span>
                            </Label>
                            <Textarea
                                id="audit_notes"
                                rows={3}
                                placeholder="Any notable events, observations, or exceptions for this business date…"
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                maxLength={2000}
                            />
                            {errors.notes && (
                                <p className="text-xs text-rose-500">{errors.notes}</p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button
                            type="submit"
                            disabled={processing || !data.audit_date}
                            className="gap-2"
                        >
                            <Moon className="size-4" />
                            {processing ? 'Running Audit…' : 'Run Night Audit'}
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={nightAuditIndex.url()}>Cancel</Link>
                        </Button>
                    </div>
                </form>
            </PageShell>
        </>
    );
}
