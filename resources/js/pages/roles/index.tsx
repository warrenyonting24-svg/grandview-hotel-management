import { Head, Link, router } from '@inertiajs/react';
import {
    Edit3,
    KeyRound,
    Lock,
    Plus,
    Shield,
    ShieldAlert,
    ShieldCheck,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { Panel } from '@/components/data-table';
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
import type { GroupedPermissions, RoleItem } from '@/types';

type Props = {
    roles: RoleItem[];
    groupedPermissions: GroupedPermissions;
    totalPermissionsCount: number;
    canCreate?: boolean;
    canUpdate?: boolean;
    canDelete?: boolean;
};

const ROLE_BADGE_STYLES: Record<string, string> = {
    super_admin: 'bg-brand-burgundy/15 text-brand-burgundy border-brand-burgundy/30 font-medium',
    admin: 'bg-brand-navy/10 dark:bg-sky-500/10 text-brand-navy dark:text-sky-300 border-brand-navy/20 dark:border-sky-500/30',
    manager: 'bg-brand-navy/10 dark:bg-sky-500/10 text-brand-navy dark:text-sky-300 border-brand-navy/20 dark:border-sky-500/30',
    front_desk: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
    housekeeping: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
    finance: 'bg-indigo-500/10 text-indigo-800 dark:text-indigo-300 border-indigo-500/20',
    customer: 'bg-[#C8A96B]/15 text-[#7A5B13] dark:text-[#E2C78E] border-[#C8A96B]/35',
};

const ROLE_DESCRIPTIONS: Record<string, string> = {
    super_admin: 'Full system administration, governance, and RBAC control',
    admin: 'Administrative management and system configuration',
    manager: 'Departmental oversight, personnel supervision, and operations',
    front_desk: 'Guest reception, check-ins, check-outs, and room allocations',
    housekeeping: 'Room cleanliness rack, inspection, and maintenance tracking',
    finance: 'Guest folios, billing audits, payment records, and cash control',
    customer: 'Public portal, booking reservations, and personal account access',
};

export default function RolesIndex({
    roles,
    totalPermissionsCount,
    canCreate = false,
    canUpdate = false,
    canDelete = false,
}: Props) {
    const [roleToDelete, setRoleToDelete] = useState<RoleItem | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const totalStaffAssigned = roles.reduce((sum, r) => sum + r.users_count, 0);

    function handleDeleteRole() {
        if (!roleToDelete) return;
        setIsDeleting(true);
        router.delete(`/roles/${roleToDelete.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setIsDeleteDialogOpen(false);
                setRoleToDelete(null);
            },
        });
    }

    return (
        <>
            <Head title="Roles & Permissions - Grandview Hotel" />
            <PageShell>
                <Heading
                    eyebrow="Administration"
                    title="Roles & Permissions"
                    description="Hotel departmental role definitions, authorization matrix, and granular security permissions."
                    actions={
                        canCreate ? (
                            <Button asChild className="gap-2 bg-brand-burgundy text-white hover:bg-brand-burgundy/90">
                                <Link href="/roles/create">
                                    <Plus className="size-4" />
                                    Create Role
                                </Link>
                            </Button>
                        ) : null
                    }
                />

                {/* Metric Summary Cards */}
                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-burgundy/10 text-brand-burgundy">
                                <ShieldCheck className="size-5" />
                            </div>
                            <div>
                                <p className="text-xs uppercase tracking-wider text-muted-foreground">Configured Roles</p>
                                <p className="font-serif text-2xl font-semibold text-foreground">{roles.length}</p>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400">
                                <KeyRound className="size-5" />
                            </div>
                            <div>
                                <p className="text-xs uppercase tracking-wider text-muted-foreground">System Permissions</p>
                                <p className="font-serif text-2xl font-semibold text-foreground">{totalPermissionsCount}</p>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-navy/10 text-brand-navy dark:bg-sky-500/10 dark:text-sky-300">
                                <Users className="size-5" />
                            </div>
                            <div>
                                <p className="text-xs uppercase tracking-wider text-muted-foreground">Users Assigned</p>
                                <p className="font-serif text-2xl font-semibold text-foreground">{totalStaffAssigned}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Roles Table */}
                <Panel title="Departmental Roles & Authority Matrix">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[720px] table-fixed border-collapse text-left text-sm">
                            <colgroup>
                                <col className="w-[36%]" />
                                <col className="w-[18%]" />
                                <col className="w-[15%]" />
                                <col className="w-[17%]" />
                                <col className="w-[14%]" />
                            </colgroup>
                            <thead className="border-b border-border bg-brand-ivory-deep/70 dark:bg-brand-surface-raised/80">
                                <tr className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-foreground/80">
                                        Role Name & Responsibility
                                    </th>
                                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-foreground/80">
                                        Classification
                                    </th>
                                    <th scope="col" className="px-5 py-3.5 text-center font-semibold text-foreground/80">
                                        Staff Assigned
                                    </th>
                                    <th scope="col" className="px-5 py-3.5 text-center font-semibold text-foreground/80">
                                        Active Permissions
                                    </th>
                                    <th scope="col" className="px-5 py-3.5 text-right font-semibold text-foreground/80">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {roles.map((role) => (
                                    <tr
                                        key={role.id}
                                        className="transition-colors hover:bg-brand-ivory-deep/40 dark:hover:bg-brand-surface-raised/50"
                                    >
                                        <td className="px-5 py-3.5 align-middle">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${
                                                        role.is_protected
                                                            ? 'border-brand-burgundy/30 bg-brand-burgundy/10 text-brand-burgundy'
                                                            : 'border-border bg-muted/40 text-muted-foreground'
                                                    }`}
                                                >
                                                    {role.is_protected ? (
                                                        <ShieldAlert className="size-5" />
                                                    ) : (
                                                        <Shield className="size-4" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <Link
                                                            href={canUpdate ? `/roles/${role.id}/edit` : '#'}
                                                            className={
                                                                canUpdate
                                                                    ? 'font-serif text-lg font-medium text-foreground hover:text-brand-burgundy'
                                                                    : 'font-serif text-lg font-medium text-foreground'
                                                            }
                                                        >
                                                            {role.label}
                                                        </Link>
                                                        {role.is_protected && (
                                                            <span className="inline-flex items-center gap-1 rounded bg-brand-burgundy/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase text-brand-burgundy">
                                                                <Lock className="size-2.5" />
                                                                Protected
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="max-w-md truncate text-xs text-muted-foreground">
                                                        {ROLE_DESCRIPTIONS[role.name] ?? 'Custom hotel departmental authority configuration'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-5 py-3.5 align-middle">
                                            <span
                                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide uppercase ${
                                                    ROLE_BADGE_STYLES[role.name] ?? 'border-border bg-muted text-muted-foreground'
                                                }`}
                                            >
                                                {role.is_protected ? 'Protected Core Role' : role.is_system ? 'Core Hotel Role' : 'Custom Role'}
                                            </span>
                                        </td>

                                        <td className="px-5 py-3.5 text-center align-middle">
                                            <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
                                                <Users className="size-3 text-muted-foreground" />
                                                {role.users_count} {role.users_count === 1 ? 'user' : 'users'}
                                            </span>
                                        </td>

                                        <td className="px-5 py-3.5 text-center align-middle">
                                            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                                                <KeyRound className="size-3" />
                                                {role.permissions_count} of {totalPermissionsCount}
                                            </span>
                                        </td>

                                        <td className="px-5 py-3.5 text-right align-middle">
                                            <div className="flex items-center justify-end gap-2">
                                                {canUpdate && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                        className="hover:border-brand-burgundy hover:text-brand-burgundy"
                                                    >
                                                        <Link href={`/roles/${role.id}/edit`} className="gap-1.5">
                                                            <Edit3 className="size-3.5" />
                                                            Configure
                                                        </Link>
                                                    </Button>
                                                )}

                                                {role.is_system ? (
                                                    <span
                                                        className="inline-flex size-8 cursor-not-allowed items-center justify-center rounded-md text-muted-foreground/40"
                                                        title="Core hotel system roles cannot be deleted"
                                                        aria-label="Core system role protected from deletion"
                                                    >
                                                        <Lock className="size-3.5" />
                                                    </span>
                                                ) : canDelete ? (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setRoleToDelete(role);
                                                            setIsDeleteDialogOpen(true);
                                                        }}
                                                        className="text-destructive hover:bg-destructive/10"
                                                        title="Delete custom role"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                ) : null}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Panel>
            </PageShell>

            {/* Delete Custom Role Confirmation Dialog */}
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl">Delete Custom Role</DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground">
                            Are you sure you want to delete role <strong className="text-foreground">{roleToDelete?.label}</strong>?
                            Roles with active assigned staff members cannot be removed.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2">
                        <DialogClose asChild>
                            <Button variant="outline" disabled={isDeleting}>Cancel</Button>
                        </DialogClose>
                        <Button
                            variant="destructive"
                            onClick={handleDeleteRole}
                            disabled={isDeleting}
                            className="gap-2"
                        >
                            {isDeleting && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                            Confirm Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

RolesIndex.layout = {
    breadcrumbs: [
        { title: 'Administration', href: '#' },
        { title: 'Roles & Permissions', href: '/roles' },
    ],
};
