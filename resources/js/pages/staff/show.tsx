import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart3,
    Bed,
    Calendar,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    CreditCard,
    Edit3,
    FileText,
    History,
    KeyRound,
    LayoutDashboard,
    Mail,
    Moon,
    Receipt,
    Search,
    Shield,
    ShieldCheck,
    Sparkles,
    Trash2,
    UserCheck,
    UserCog,
    UserX,
    Users,
    XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatRoleLabel } from '@/lib/format';
import type { StaffRole, StaffUser } from '@/types';

type Props = {
    staffUser: StaffUser & {
        roles?: string[];
        direct_permissions?: string[];
        role_permissions?: string[];
        all_permissions?: string[];
    };
    groupedPermissions?: Record<string, Record<string, string>>;
    recentLogs: Array<{
        id: number;
        action: string;
        description: string;
        created_at: string | null;
    }>;
    canUpdate?: boolean;
    canDelete?: boolean;
    canDisable?: boolean;
};

const ROLE_STYLES: Record<StaffRole, string> = {
    super_admin: 'bg-brand-burgundy/15 text-brand-burgundy dark:text-rose-300 border-brand-burgundy/30',
    admin: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
    manager: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
    front_desk: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    housekeeping: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
    finance: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
    customer: 'bg-[#C8A96B]/15 text-[#7A5B13] dark:text-[#E2C78E] border-[#C8A96B]/35',
};

const MODULE_METADATA: Record<
    string,
    { icon: React.ComponentType<{ className?: string }>; description: string }
> = {
    'Reservations': {
        icon: Calendar,
        description: 'Room booking lifecycle, confirmation workflows, cancellations, and reservation changes.',
    },
    'Guests': {
        icon: Users,
        description: 'Guest profile master records, contact information, identity archives, and profile merges.',
    },
    'Front Desk Operations': {
        icon: KeyRound,
        description: 'Daily check-in and check-out, room moves, no-show processing, and key management.',
    },
    'Rooms': {
        icon: Bed,
        description: 'Room inventory, room type pricing, occupancy readiness, and physical room maintenance.',
    },
    'Housekeeping': {
        icon: Sparkles,
        description: 'Housekeeping board, turnaround assignments, and room cleaning status coordination.',
    },
    'Folio and Billing': {
        icon: Receipt,
        description: 'Guest folios, transaction posting, itemized billing lines, and invoice balance tracking.',
    },
    'Payments': {
        icon: CreditCard,
        description: 'Cash, cards, electronic bank transfers, receipt verification, and refund operations.',
    },
    'Reports': {
        icon: BarChart3,
        description: 'Managerial revenue journals, occupancy analytics, operational KPIs, and data exports.',
    },
    'Night Audit': {
        icon: Moon,
        description: 'Daily night audit runs, business date closure, and automated room charge postings.',
    },
    'Documents': {
        icon: FileText,
        description: 'Guest registration cards, printable folio statements, payment vouchers, and official receipts.',
    },
    'Staff and User Management': {
        icon: UserCog,
        description: 'Staff account directory, user lifecycle management, account disabling, and credential controls.',
    },
    'Roles and Access Control': {
        icon: Shield,
        description: 'Spatie RBAC roles, permission assignments, and system authorization governance.',
    },
    'Dashboard & Core': {
        icon: LayoutDashboard,
        description: 'Staff portal dashboard access, quick stats, and global property system settings.',
    },
};

const DEFAULT_MODULE_MAP: Record<string, Record<string, string>> = {
    'Reservations': {
        'reservations.view': 'View Reservations',
        'reservations.create': 'Create Reservations',
        'reservations.update': 'Update Reservations',
        'reservations.cancel': 'Cancel Reservations',
        'reservations.confirm': 'Confirm Reservations',
        'manage reservations': 'Manage Reservations',
    },
    'Guests': {
        'guests.view': 'View Guests',
        'guests.create': 'Create Guests',
        'guests.update': 'Update Guests',
        'guests.update_stay_details': 'Update Stay Details & Notes',
        'guests.merge': 'Merge Guests',
        'manage guests': 'Manage Guests',
    },
    'Front Desk Operations': {
        'checkin.perform': 'Perform Check-In',
        'checkout.perform': 'Perform Check-Out',
        'room_move.perform': 'Perform Room Move',
        'no_show.perform': 'Mark Reservation No-Show',
        'manage check-ins': 'Manage Check-Ins',
        'manage check-outs': 'Manage Check-Outs',
    },
    'Rooms': {
        'rooms.view': 'View Rooms Inventory',
        'rooms.create': 'Create Rooms',
        'rooms.update': 'Update Rooms',
        'rooms.status_update': 'Change Room Status',
        'manage rooms': 'Manage Rooms',
    },
    'Housekeeping': {
        'housekeeping.view': 'View Housekeeping Rack',
        'housekeeping.status_update': 'Update Cleaning Status',
    },
    'Folio and Billing': {
        'folio.view': 'View Guest Folios',
        'folio.charge': 'Post Folio Charges',
    },
    'Payments': {
        'payment.view': 'View Payments',
        'payment.create': 'Record Payments',
        'payment.refund': 'Process Refunds',
        'manage payments': 'Manage Payments',
    },
    'Reports': {
        'reports.view': 'View Reports',
        'reports.financial': 'View Financial Reports',
        'reports.operational': 'View Operational Reports',
        'view reports': 'View System Reports',
    },
    'Night Audit': {
        'night_audit.view': 'View Night Audit Runs',
        'night_audit.run': 'Execute Night Audit',
    },
    'Documents': {
        'documents.view': 'View Registration Cards & Invoices',
        'documents.print': 'Print Receipts & Cards',
    },
    'Staff and User Management': {
        'staff.view': 'View Users/Staff',
        'staff.create': 'Create Users/Staff',
        'staff.update': 'Edit Users/Staff',
        'staff.delete': 'Delete Users/Staff',
        'staff.disable': 'Disable/Reactivate Users',
        'users.view': 'View Users (CRUD)',
        'users.create': 'Create Users (CRUD)',
        'users.edit': 'Edit Users (CRUD)',
        'users.delete': 'Delete Users (CRUD)',
        'manage staff': 'Manage Staff Operations',
    },
    'Roles and Access Control': {
        'roles.view': 'View Roles',
        'roles.create': 'Create Roles',
        'roles.update': 'Edit Roles',
        'roles.delete': 'Delete Roles',
        'permissions.view': 'View Permissions',
        'permissions.assign': 'Assign Direct Permissions',
    },
    'Dashboard & Core': {
        'view dashboard': 'Access Staff Dashboard',
        'settings.view': 'View System Settings',
        'settings.update': 'Update System Settings',
        'manage settings': 'Manage System Settings',
    },
};

function formatDateTime(isoString?: string | null): string {
    if (!isoString) return '—';
    try {
        const d = new Date(isoString);
        return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    } catch {
        return '—';
    }
}

export default function StaffShow({
    staffUser,
    groupedPermissions,
    recentLogs = [],
    canUpdate = false,
    canDelete = false,
    canDisable = false,
}: Props) {
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [sourceFilter, setSourceFilter] = useState<'all' | 'inherited' | 'direct'>('all');
    const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});

    function handleDelete() {
        setIsDeleting(true);
        router.delete(`/staff/${staffUser.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setIsDeleteDialogOpen(false);
            },
        });
    }

    function handleToggleStatus() {
        router.patch(`/staff/${staffUser.id}/status`);
    }

    // Permission sets
    const directSet = useMemo(
        () => new Set(staffUser.direct_permissions ?? []),
        [staffUser.direct_permissions],
    );

    const roleSet = useMemo(() => {
        if (staffUser.role_permissions) {
            return new Set(staffUser.role_permissions);
        }
        // Fallback: all effective permissions minus direct
        return new Set((staffUser.all_permissions ?? []).filter((p) => !directSet.has(p)));
    }, [staffUser.role_permissions, staffUser.all_permissions, directSet]);

    const effectiveSet = useMemo(
        () => new Set(staffUser.all_permissions ?? []),
        [staffUser.all_permissions],
    );

    const moduleDefinitions = useMemo(
        () => groupedPermissions ?? DEFAULT_MODULE_MAP,
        [groupedPermissions],
    );

    // Group effective permissions into modules
    const parsedModules = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        const results: Array<{
            name: string;
            icon: React.ComponentType<{ className?: string }>;
            description: string;
            totalAvailable: number;
            userPermissions: Array<{
                code: string;
                label: string;
                isDirect: boolean;
                isInherited: boolean;
            }>;
        }> = [];

        Object.entries(moduleDefinitions).forEach(([moduleName, permMap]) => {
            const moduleMeta = MODULE_METADATA[moduleName] ?? {
                icon: Shield,
                description: 'Module permissions and authorization policies.',
            };

            const userPermsInModule: Array<{
                code: string;
                label: string;
                isDirect: boolean;
                isInherited: boolean;
            }> = [];

            Object.entries(permMap).forEach(([code, label]) => {
                const isEffective = effectiveSet.has(code);
                if (!isEffective) return;

                const isDirect = directSet.has(code);
                const isInherited = roleSet.has(code);

                // Filter by source tab
                if (sourceFilter === 'direct' && !isDirect) return;
                if (sourceFilter === 'inherited' && !isInherited) return;

                // Filter by search query
                if (query) {
                    const matchesName = moduleName.toLowerCase().includes(query);
                    const matchesCode = code.toLowerCase().includes(query);
                    const matchesLabel = label.toLowerCase().includes(query);
                    if (!matchesName && !matchesCode && !matchesLabel) return;
                }

                userPermsInModule.push({
                    code,
                    label,
                    isDirect,
                    isInherited,
                });
            });

            // "Do not invent permissions or display modules that have no relevant permissions"
            if (userPermsInModule.length > 0) {
                results.push({
                    name: moduleName,
                    icon: moduleMeta.icon,
                    description: moduleMeta.description,
                    totalAvailable: Object.keys(permMap).length,
                    userPermissions: userPermsInModule,
                });
            }
        });

        return results;
    }, [moduleDefinitions, effectiveSet, directSet, roleSet, sourceFilter, searchQuery]);

    const totalEffectiveCount = effectiveSet.size;
    const totalInheritedCount = roleSet.size;
    const totalDirectCount = directSet.size;

    const allCollapsed = useMemo(() => {
        if (parsedModules.length === 0) return false;
        return parsedModules.every((m) => collapsedModules[m.name] === true);
    }, [parsedModules, collapsedModules]);

    function toggleModule(moduleName: string) {
        setCollapsedModules((prev) => ({
            ...prev,
            [moduleName]: !prev[moduleName],
        }));
    }

    function toggleAllModules() {
        if (allCollapsed) {
            // Expand all
            setCollapsedModules({});
        } else {
            // Collapse all
            const next: Record<string, boolean> = {};
            parsedModules.forEach((m) => {
                next[m.name] = true;
            });
            setCollapsedModules(next);
        }
    }

    return (
        <>
            <Head title={`User Details - ${staffUser.name} | Grandview Hotel & Suites`} />

            <PageShell>
                <div className="flex flex-col gap-6">
                    {/* Top Action Toolbar */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                            <Button variant="outline" size="sm" asChild className="h-9 gap-2 shadow-xs">
                                <Link href="/staff">
                                    <ArrowLeft className="size-4" />
                                    <span>Back to Staff</span>
                                </Link>
                            </Button>
                            <div className="h-4 w-px bg-border hidden sm:block" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Staff Directory &rsaquo; User Profile
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {canDisable && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleToggleStatus}
                                    className="h-9 gap-1.5 shadow-xs"
                                >
                                    {staffUser.is_active ? (
                                        <>
                                            <UserX className="size-4 text-amber-600 dark:text-amber-400" />
                                            <span>Deactivate Account</span>
                                        </>
                                    ) : (
                                        <>
                                            <UserCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                                            <span>Reactivate Account</span>
                                        </>
                                    )}
                                </Button>
                            )}

                            {canUpdate && (
                                <Button
                                    size="sm"
                                    asChild
                                    className="h-9 gap-1.5 bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-xs"
                                >
                                    <Link href={`/staff/${staffUser.id}/edit`}>
                                        <Edit3 className="size-4" />
                                        <span>Edit User</span>
                                    </Link>
                                </Button>
                            )}

                            {canDelete && (
                                <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => setIsDeleteDialogOpen(true)}
                                    className="h-9 gap-1.5 shadow-xs"
                                >
                                    <Trash2 className="size-4" />
                                    <span>Delete User</span>
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* User Profile Header Card */}
                    <div className="overflow-hidden rounded-xl border border-border bg-card p-6 shadow-xs sm:p-7">
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                            {/* Avatar */}
                            {staffUser.avatar ? (
                                <img
                                    src={staffUser.avatar}
                                    alt={staffUser.name}
                                    className="size-20 shrink-0 rounded-xl border border-border object-cover shadow-xs"
                                />
                            ) : (
                                <div className="flex size-20 shrink-0 items-center justify-center rounded-xl border border-brand-burgundy/30 bg-brand-burgundy/10 font-serif text-3xl font-bold text-brand-burgundy dark:bg-brand-burgundy/20 shadow-xs">
                                    {staffUser.name.charAt(0).toUpperCase()}
                                </div>
                            )}

                            {/* Info */}
                            <div className="flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-3">
                                    <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                                        {staffUser.name}
                                    </h1>

                                    {/* Role Badge */}
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold uppercase tracking-wider ${ROLE_STYLES[staffUser.role] ?? 'bg-muted text-muted-foreground'}`}
                                    >
                                        <Shield className="size-3" />
                                        {formatRoleLabel(staffUser.role)}
                                    </span>

                                    {/* Status Badge */}
                                    {staffUser.is_active ? (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                                            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                            Active
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                                            <span className="size-1.5 rounded-full bg-muted-foreground" />
                                            Inactive
                                        </span>
                                    )}
                                </div>

                                {/* Email & Join Date with proper spacing */}
                                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                                    <div className="flex items-center gap-2">
                                        <Mail className="size-4 shrink-0 text-brand-burgundy dark:text-brand-gold-text" />
                                        <span className="font-medium text-foreground">{staffUser.email}</span>
                                    </div>

                                    {staffUser.created_at && (
                                        <div className="flex items-center gap-2">
                                            <Calendar className="size-4 shrink-0 text-muted-foreground" />
                                            <span>
                                                Joined {new Date(staffUser.created_at).toLocaleDateString('en-US', {
                                                    month: 'short',
                                                    day: 'numeric',
                                                    year: 'numeric',
                                                })}
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground/80">
                                        <span>User ID:</span>
                                        <span className="font-semibold text-foreground">#{staffUser.id}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Main Two-Column Layout */}
                    <div className="grid gap-6 lg:grid-cols-12">
                        {/* Left Column: Account Information (col-span-4) */}
                        <div className="space-y-6 lg:col-span-4">
                            {/* Account Metadata Card */}
                            <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
                                <div className="border-b border-border/80 pb-3 mb-4">
                                    <h2 className="font-serif text-lg font-semibold text-foreground">
                                        Account Metadata
                                    </h2>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        System identity and verification status.
                                    </p>
                                </div>

                                <dl className="divide-y divide-border/60 text-sm">
                                    <div className="flex items-center justify-between py-3">
                                        <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                            User ID
                                        </dt>
                                        <dd className="font-mono text-xs font-bold text-foreground">
                                            #{staffUser.id}
                                        </dd>
                                    </div>

                                    <div className="flex items-center justify-between py-3">
                                        <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                            Assigned Role
                                        </dt>
                                        <dd className="font-medium text-foreground">
                                            {formatRoleLabel(staffUser.role)}
                                        </dd>
                                    </div>

                                    <div className="flex items-center justify-between py-3">
                                        <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                            Account Status
                                        </dt>
                                        <dd>
                                            {staffUser.is_active ? (
                                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                    Active
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                                                    <XCircle className="size-4 shrink-0 text-muted-foreground" />
                                                    Inactive
                                                </span>
                                            )}
                                        </dd>
                                    </div>

                                    <div className="flex items-center justify-between py-3">
                                        <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                            Email Verified
                                        </dt>
                                        <dd>
                                            {staffUser.email_verified_at ? (
                                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                    Verified
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                                    <Clock className="size-4 shrink-0" />
                                                    Pending
                                                </span>
                                            )}
                                        </dd>
                                    </div>

                                    <div className="flex items-center justify-between py-3">
                                        <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                            Created At
                                        </dt>
                                        <dd className="text-right text-xs font-medium text-foreground">
                                            {formatDateTime(staffUser.created_at)}
                                        </dd>
                                    </div>

                                    {staffUser.updated_at && (
                                        <div className="flex items-center justify-between py-3">
                                            <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                                Last Updated
                                            </dt>
                                            <dd className="text-right text-xs font-medium text-foreground">
                                                {formatDateTime(staffUser.updated_at)}
                                            </dd>
                                        </div>
                                    )}
                                </dl>
                            </div>

                            {/* Spatie Role Assignment Card */}
                            <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
                                <div className="border-b border-border/80 pb-3 mb-4">
                                    <h2 className="font-serif text-lg font-semibold text-foreground">
                                        Spatie Role Assignment
                                    </h2>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        Synchronized Spatie RBAC database roles for server-side authorization:
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex flex-wrap gap-2">
                                        {staffUser.roles && staffUser.roles.length > 0 ? (
                                            staffUser.roles.map((r) => (
                                                <span
                                                    key={r}
                                                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-burgundy/30 bg-brand-burgundy/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-brand-burgundy dark:bg-brand-burgundy/20 dark:text-rose-300"
                                                >
                                                    <Shield className="size-3.5" />
                                                    {r}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="text-xs italic text-muted-foreground">
                                                Inherits default role from system matrix ({staffUser.role})
                                            </span>
                                        )}
                                    </div>

                                    <div className="rounded-lg border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground leading-relaxed">
                                        All permissions are dynamically enforced at the controller and policy levels
                                        based on this synchronized Spatie role assignment.
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Structured Permissions Breakdown (col-span-8) */}
                        <div className="space-y-5 lg:col-span-8">
                            <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
                                {/* Header & KPI Stats */}
                                <div className="flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <ShieldCheck className="size-5 text-brand-burgundy dark:text-brand-gold-text" />
                                            <h2 className="font-serif text-xl font-semibold text-foreground">
                                                Permissions Breakdown
                                            </h2>
                                        </div>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Granular authorizations granted directly and inherited through assigned roles.
                                        </p>
                                    </div>

                                    {/* Stats Badges */}
                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1 text-xs font-medium">
                                            <span className="font-mono font-bold text-foreground">{totalEffectiveCount}</span>
                                            <span className="text-muted-foreground">Effective</span>
                                        </div>
                                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-800 dark:text-sky-300">
                                            <span className="font-mono font-bold">{totalInheritedCount}</span>
                                            <span>Inherited</span>
                                        </div>
                                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                                            <span className="font-mono font-bold">{totalDirectCount}</span>
                                            <span>Direct</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Controls Toolbar: Search, Source Filter Tabs, Expand/Collapse */}
                                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    {/* Source Filter Tabs */}
                                    <div className="flex items-center rounded-lg border border-border bg-muted/40 p-1 text-xs font-medium">
                                        <button
                                            type="button"
                                            onClick={() => setSourceFilter('all')}
                                            className={`rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
                                                sourceFilter === 'all'
                                                    ? 'bg-card text-foreground font-semibold shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            All Effective ({totalEffectiveCount})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSourceFilter('inherited')}
                                            className={`rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
                                                sourceFilter === 'inherited'
                                                    ? 'bg-card text-foreground font-semibold shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            Inherited ({totalInheritedCount})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSourceFilter('direct')}
                                            className={`rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
                                                sourceFilter === 'direct'
                                                    ? 'bg-card text-foreground font-semibold shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            Direct ({totalDirectCount})
                                        </button>
                                    </div>

                                    {/* Search & Collapse All */}
                                    <div className="flex items-center gap-2">
                                        <div className="relative flex-1 sm:w-64">
                                            <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <Input
                                                type="text"
                                                placeholder="Search permissions..."
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                className="h-9 pl-9 pr-8 text-xs bg-card"
                                            />
                                            {searchQuery && (
                                                <button
                                                    type="button"
                                                    onClick={() => setSearchQuery('')}
                                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                                >
                                                    <span className="text-xs">&times;</span>
                                                </button>
                                            )}
                                        </div>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={toggleAllModules}
                                            className="h-9 px-3 text-xs gap-1.5 shrink-0"
                                        >
                                            {allCollapsed ? (
                                                <>
                                                    <ChevronDown className="size-3.5" />
                                                    <span>Expand All</span>
                                                </>
                                            ) : (
                                                <>
                                                    <ChevronUp className="size-3.5" />
                                                    <span>Collapse All</span>
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </div>

                                {/* Modules List */}
                                <div className="mt-5 space-y-3.5">
                                    {parsedModules.length > 0 ? (
                                        parsedModules.map((mod) => {
                                            const isCollapsed = collapsedModules[mod.name] === true;
                                            const ModuleIcon = mod.icon;

                                            return (
                                                <div
                                                    key={mod.name}
                                                    className="overflow-hidden rounded-xl border border-border/80 bg-card transition-colors shadow-2xs"
                                                >
                                                    {/* Module Header Bar */}
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleModule(mod.name)}
                                                        className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-muted/30 cursor-pointer"
                                                        aria-expanded={!isCollapsed}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-brand-burgundy dark:text-brand-gold-text">
                                                                <ModuleIcon className="size-4" />
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-sm font-semibold text-foreground">
                                                                        {mod.name}
                                                                    </span>
                                                                    <span className="rounded-full border border-border/70 bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                                                                        {mod.userPermissions.length} granted
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                                                    {mod.description}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-2 pl-3">
                                                            {isCollapsed ? (
                                                                <ChevronDown className="size-4 text-muted-foreground" />
                                                            ) : (
                                                                <ChevronUp className="size-4 text-muted-foreground" />
                                                            )}
                                                        </div>
                                                    </button>

                                                    {/* Module Permissions Grid */}
                                                    {!isCollapsed && (
                                                        <div className="border-t border-border/60 bg-muted/15 p-4">
                                                            <div className="grid gap-2 sm:grid-cols-2">
                                                                {mod.userPermissions.map((perm) => (
                                                                    <div
                                                                        key={perm.code}
                                                                        className="flex flex-col justify-between gap-1.5 rounded-lg border border-border/70 bg-card p-3 shadow-2xs transition-colors hover:border-brand-burgundy/40"
                                                                    >
                                                                        <div className="flex items-start justify-between gap-2">
                                                                            <span className="text-xs font-semibold text-foreground leading-snug">
                                                                                {perm.label}
                                                                            </span>
                                                                            {perm.isDirect ? (
                                                                                <span
                                                                                    className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-300"
                                                                                    title="Explicitly assigned direct permission"
                                                                                >
                                                                                    <KeyRound className="size-2.5" />
                                                                                    Direct
                                                                                </span>
                                                                            ) : (
                                                                                <span
                                                                                    className="inline-flex shrink-0 items-center gap-1 rounded border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-800 dark:text-sky-300"
                                                                                    title={`Inherited through ${formatRoleLabel(staffUser.role)} role`}
                                                                                >
                                                                                    <Shield className="size-2.5" />
                                                                                    Role
                                                                                </span>
                                                                            )}
                                                                        </div>

                                                                        <span className="font-mono text-[11px] text-muted-foreground tracking-tight select-all">
                                                                            {perm.code}
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="rounded-xl border border-dashed border-border p-8 text-center">
                                            <p className="text-sm font-medium text-foreground">
                                                No permissions found
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                {searchQuery
                                                    ? `No authorizations matched the search term "${searchQuery}".`
                                                    : 'This user has no active authorizations under the selected filter.'}
                                            </p>
                                            {searchQuery && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setSearchQuery('')}
                                                    className="mt-3 text-xs"
                                                >
                                                    Clear Search
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Full-Width Recent System Activity & Audit Trail */}
                    <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
                        <div className="flex flex-col gap-1 border-b border-border/80 pb-4 mb-5 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <div className="flex items-center gap-2">
                                    <History className="size-5 text-brand-burgundy dark:text-brand-gold-text" />
                                    <h2 className="font-serif text-xl font-semibold text-foreground">
                                        Recent System Activity & Audit Trail
                                    </h2>
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Chronological audit log events associated with this account and their administrative actions.
                                </p>
                            </div>

                            <span className="text-xs font-mono text-muted-foreground">
                                {recentLogs.length} events on record
                            </span>
                        </div>

                        {recentLogs.length > 0 ? (
                            <div className="overflow-x-auto rounded-lg border border-border/70">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border/70">
                                        <tr>
                                            <th scope="col" className="px-4 py-3.5 w-48">
                                                Action
                                            </th>
                                            <th scope="col" className="px-4 py-3.5">
                                                Description
                                            </th>
                                            <th scope="col" className="px-4 py-3.5 text-right w-52">
                                                Timestamp
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {recentLogs.map((log) => (
                                            <tr
                                                key={log.id}
                                                className="transition-colors hover:bg-muted/20"
                                            >
                                                <td className="px-4 py-3.5 align-top">
                                                    <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                                                        {log.action}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 text-xs text-foreground/90 leading-relaxed align-top">
                                                    {log.description}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-mono text-xs text-muted-foreground align-top whitespace-nowrap">
                                                    {formatDateTime(log.created_at)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="rounded-lg border border-dashed border-border p-8 text-center">
                                <Clock className="mx-auto size-6 text-muted-foreground/60 mb-2" />
                                <p className="text-xs font-medium text-foreground">
                                    No audit activity recorded
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    There are no recent audit logs associated with this user account.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </PageShell>

            {/* Delete Confirmation Modal */}
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl">Delete User Account</DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground">
                            Are you sure you want to permanently delete{' '}
                            <strong className="text-foreground">{staffUser.name}</strong> ({staffUser.email})?
                            This will revoke all assigned Spatie roles and permissions. This operation cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2">
                        <DialogClose asChild>
                            <Button variant="outline" disabled={isDeleting}>
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            variant="destructive"
                            onClick={handleDelete}
                            disabled={isDeleting}
                            className="gap-2"
                        >
                            {isDeleting && (
                                <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            )}
                            Confirm Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

StaffShow.layout = {
    breadcrumbs: [
        { title: 'Staff', href: '/staff' },
        { title: 'User Details', href: '#' },
    ],
};
