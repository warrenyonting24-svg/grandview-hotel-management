import { Head } from '@inertiajs/react';
import {
    AlertTriangle,
    Bell,
    CheckCircle2,
    Lock,
    Mail,
    Radio,
    Shield,
    Smartphone,
} from 'lucide-react';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { formatRole } from '@/lib/format';
import { edit as editNotifications } from '@/routes/notifications';

type Props = {
    user: {
        name: string;
        email: string;
        role: string;
        role_label: string;
    };
};

export default function Notifications({ user }: Props) {
    return (
        <div className="space-y-6">
            <Head title="Notification Preferences" />

            {/* Channels Overview */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Delivery Channels"
                        description="Active channels delivering system communications and operations alerts."
                    />
                    <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium text-xs self-start sm:self-auto"
                    >
                        Active Channels
                    </Badge>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    {/* Primary Email Channel */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-foreground flex items-center gap-2">
                                <Mail className="size-4 text-brand-burgundy dark:text-rose-400" />
                                Email Notifications
                            </span>
                            <Badge variant="secondary" className="text-[10px]">
                                Configured
                            </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Dispatched to your registered and verified email address:
                        </p>
                        <div className="font-mono text-xs font-semibold text-foreground bg-card/80 p-2 rounded-lg border border-border/60 truncate">
                            {user.email}
                        </div>
                    </div>

                    {/* In-App Live Activity */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-foreground flex items-center gap-2">
                                <Radio className="size-4 text-[#C8A96B]" />
                                Real-Time In-App Feedback
                            </span>
                            <Badge variant="secondary" className="text-[10px]">
                                Enabled
                            </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Interactive toast messages, flash banners, and progress indicators during active sessions.
                        </p>
                        <div className="text-[11px] text-muted-foreground bg-card/80 p-2 rounded-lg border border-border/60">
                            Managed by Grandview Toast &amp; Sonner notification framework
                        </div>
                    </div>
                </div>
            </div>

            {/* Mandatory Security Alerts */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Security-Critical Alerts"
                        description="Mandatory notifications required for account integrity and hotel compliance."
                    />
                    <Badge
                        variant="outline"
                        className="border-[#C8A96B]/50 bg-[#C8A96B]/10 text-brand-gold-soft font-semibold text-xs self-start sm:self-auto"
                    >
                        Policy Enforced
                    </Badge>
                </div>

                <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-3">
                    <div className="flex items-start gap-3">
                        <Shield className="size-5 text-[#C8A96B] shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <h4 className="text-xs font-semibold text-foreground">
                                Standing Compliance Policy
                            </h4>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                                Under Grandview Hotel &amp; Suites property management policies,
                                security-critical notifications cannot be disabled. These alerts are
                                automatically transmitted whenever security events occur:
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 pt-2 border-t border-border/60 text-xs">
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                            <span>One-Time Password (OTP) verifications</span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                            <span>Password change confirmation alerts</span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                            <span>Active session and sign-in activity alerts</span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                            <span>Account status and security adjustments</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Role-Scoped Operational Feeds */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Departmental Operations Dispatch"
                        description={`Alert routing automatically configured for your role: ${formatRole(user.role)}.`}
                    />
                </div>

                <div className="space-y-3">
                    <p className="text-xs text-muted-foreground leading-relaxed">
                        Operational feeds are determined by your assigned Spatie departmental role.
                        Staff members receive relevant updates within their authorized operational modules:
                    </p>

                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                        <div className="rounded-xl border border-border/60 bg-background/50 p-3.5 space-y-1">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-brand-burgundy" />
                                Reservations &amp; Bookings
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                                Incoming reservations, approval requests, stay cancellations, and payment deposits.
                            </p>
                        </div>

                        <div className="rounded-xl border border-border/60 bg-background/50 p-3.5 space-y-1">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-emerald-500" />
                                Front Desk &amp; Room Rack
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                                Same-day arrival queues, departures, room moves, and no-show determinations.
                            </p>
                        </div>

                        <div className="rounded-xl border border-border/60 bg-background/50 p-3.5 space-y-1">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-amber-500" />
                                Housekeeping &amp; Maintenance
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                                Room cleaning requests, inspection approvals, and maintenance tickets.
                            </p>
                        </div>

                        <div className="rounded-xl border border-border/60 bg-background/50 p-3.5 space-y-1">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-sky-500" />
                                Folio &amp; Financial Audit
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                                Payment proof verification queues, charge postings, and Night Audit run completions.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

Notifications.layout = {
    breadcrumbs: [
        {
            title: 'Notification Preferences',
            href: editNotifications(),
        },
    ],
};
