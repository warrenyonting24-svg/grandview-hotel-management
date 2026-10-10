import { Head, Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    BadgeCheck,
    Calendar,
    CheckCircle2,
    Copy,
    IdCard,
    KeyRound,
    Mail,
    Shield,
    User as UserIcon,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatRole } from '@/lib/format';
import { show as showAccount } from '@/routes/account';
import { edit as editProfile } from '@/routes/profile';

type AccountData = {
    id: number;
    name: string;
    email: string;
    role: string;
    role_label: string;
    is_active: boolean;
    email_verified_at: string | null;
    created_at: string | null;
    permissions: string[];
};

type Props = {
    account: AccountData;
    canManageStaff: boolean;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export default function AccountInformation({ account, canManageStaff }: Props) {
    const [copied, setCopied] = useState(false);

    const handleCopyId = () => {
        navigator.clipboard.writeText(String(account.id));
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="space-y-6">
            <Head title="Account Information" />

            {/* Section 1: Account Metadata Overview */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Account Metadata"
                        description="Read-only system identifiers, verification status, and registration record."
                    />
                    <div className="flex items-center gap-2">
                        <Badge
                            variant="outline"
                            className="border-[#C8A96B]/40 bg-[#C8A96B]/10 text-brand-gold-soft font-semibold text-xs"
                        >
                            System Record
                        </Badge>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {/* Account ID */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                            Account ID
                            <button
                                type="button"
                                onClick={handleCopyId}
                                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[10px] font-normal"
                                title="Copy account ID"
                            >
                                <Copy className="size-3" />
                                {copied ? 'Copied' : 'Copy'}
                            </button>
                        </span>
                        <div className="font-mono text-base font-bold text-foreground">
                            #{account.id}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                            Unique database primary key
                        </p>
                    </div>

                    {/* Account Status */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Account Status
                        </span>
                        <div className="flex items-center gap-2 font-serif text-base font-semibold text-foreground">
                            <span
                                className={`size-2.5 rounded-full ${
                                    account.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                            />
                            {account.is_active ? 'Active' : 'Disabled'}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                            {account.is_active
                                ? 'Authorized for system operations'
                                : 'Account has been deactivated'}
                        </p>
                    </div>

                    {/* Email Verification */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Email Verification
                        </span>
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                            {account.email_verified_at ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                    <CheckCircle2 className="size-4" />
                                    Verified
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                                    <XCircle className="size-4" />
                                    Unverified
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate">
                            {account.email_verified_at
                                ? `Confirmed ${formatDate(account.email_verified_at)}`
                                : 'Awaiting email confirmation'}
                        </p>
                    </div>

                    {/* Full Name */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Full Name
                        </span>
                        <div className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                            <UserIcon className="size-3.5 text-muted-foreground" />
                            {account.name}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                            Managed in Profile settings
                        </p>
                    </div>

                    {/* Registered Email */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Registered Email
                        </span>
                        <div className="font-mono text-xs font-medium text-foreground truncate flex items-center gap-1.5">
                            <Mail className="size-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate">{account.email}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                            Primary login credential
                        </p>
                    </div>

                    {/* Registration Date */}
                    <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Registration Date
                        </span>
                        <div className="text-xs font-medium text-foreground flex items-center gap-1.5">
                            <Calendar className="size-3.5 text-muted-foreground" />
                            {formatDate(account.created_at)}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                            Initial account provisioning
                        </p>
                    </div>
                </div>
            </div>

            {/* Section 2: Assigned Role & Administrative Privileges */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Assigned Role & System Scope"
                        description="Departmental permissions and Spatie RBAC authorizations."
                    />
                    {canManageStaff && (
                        <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs">
                            <Link href="/staff">
                                Staff Administration
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </Button>
                    )}
                </div>

                <div className="rounded-xl border border-border/60 bg-background/50 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2.5">
                            <Shield className="size-5 text-brand-burgundy dark:text-rose-400" />
                            <span className="font-serif text-lg font-bold text-foreground">
                                {formatRole(account.role)}
                            </span>
                            <Badge
                                variant="outline"
                                className="border-[#C8A96B]/50 bg-[#C8A96B]/10 text-brand-gold-soft font-mono text-[10px] font-bold tracking-wider uppercase"
                            >
                                {account.role}
                            </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
                            Role and departmental access are strictly maintained by hotel administrators.
                            Users cannot alter their own assigned roles or elevated authorizations.
                        </p>
                    </div>

                    <Button variant="outline" size="sm" asChild className="shrink-0 text-xs">
                        <Link href={editProfile.url()}>
                            Edit Profile Details
                        </Link>
                    </Button>
                </div>

                {/* Permissions Breakdown */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                            <KeyRound className="size-3.5 text-[#C8A96B]" />
                            Effective Authorizations ({account.permissions.length})
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            Synchronized via Spatie RBAC
                        </span>
                    </div>

                    {account.permissions.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                            No granular permissions assigned directly. Access is scoped by role.
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-1.5 rounded-xl border border-border/60 bg-background/40 p-3.5 max-h-56 overflow-y-auto">
                            {account.permissions.map((perm) => (
                                <Badge
                                    key={perm}
                                    variant="secondary"
                                    className="font-mono text-[10px] px-2 py-0.5 border border-border/60 font-medium"
                                >
                                    <span className="size-1 rounded-full bg-brand-burgundy mr-1.5" />
                                    {perm}
                                </Badge>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

AccountInformation.layout = {
    breadcrumbs: [
        {
            title: 'Account Information',
            href: showAccount(),
        },
    ],
};
