import { Head, Link, router } from '@inertiajs/react';
import {
    Edit3,
    KeyRound,
    Plus,
    Shield,
    ShieldAlert,
    ShieldCheck,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import {
    DataRow,
    DataTable,
    DataTableHead,
    DataTd,
    DataTh,
    Panel,
} from '@/components/data-table';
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
    super_admin: 'bg-brand-burgundy/10 text-brand-burgundy border-brand-burgundy/20',
    admin: 'bg-brand-navy/10 dark:bg-sky-500/10 text-brand-navy dark:text-sky-300 border-brand-navy/20 dark:border-sky-500/30',
    manager: 'bg-brand-navy/10 dark:bg-sky-500/10 text-brand-navy dark:text-sky-300 border-brand-navy/20 dark:border-sky-500/30',
    front_desk: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
    housekeeping: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
    finance: 'bg-indigo-500/10 text-indigo-800 dark:text-indigo-300 border-indigo-500/20',
    customer: 'bg-[#C8A96B]/15 text-[#7A5B13] dark:text-[#E2C78E] border-[#C8A96B]/35',
};

export default function RolesIndex({
    roles,
    groupedPermissions,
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
                    description="Hotel departmental role definitions, authorization matrix, and granular Spatie RBAC permissions."
                    actions={
                        canCreate ? (
                            <Button asChild className="gap-2">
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
                                <p className="text-xs uppercase tracking-wider text-muted-foreground">Total Roles</p>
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
                                <p className="text-xs uppercase tracking-wider text-muted-foreground">Granular Permissions</p>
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
                <Panel title="Configured Roles">
                    <div className="overflow-x-auto">
                        <DataTable>
                            <DataTableHead>
                                <tr>
                                    <DataTh>Role Name</DataTh>
                                    <DataTh>Classification</DataTh>
                                    <DataTh align="center">Staff Assigned</DataTh>
                                    <DataTh align="center">Active Permissions</DataTh>
                                    <DataTh align="right">Actions</DataTh>
                                </tr>
                            </DataTableHead>
                            <tbody>
                                {roles.map((role) => (
                                    <DataRow key={role.id}>
                                        <DataTd>
                                            <div className="flex items-center gap-3">
                                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-brand-burgundy">
                                                    <Shield className="size-4" />
                                                </div>
                                                <div>
                                                    <Link
                                                        href={canUpdate ? `/roles/${role.id}/edit` : '#'}
                                                        className={canUpdate ? 'font-serif text-lg font-medium text-foreground hover:text-brand-burgundy' : 'font-serif text-lg font-medium text-foreground'}
                                                    >
                                                        {role.label}
                                                    </Link>
                                                    <p className="font-mono text-xs text-muted-foreground">
                                                        {role.name}
                                                    </p>
                                                </div>
                                            </div>
                                        </DataTd>

                                        <DataTd>
                                            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-[0.08em] uppercase ${ROLE_BADGE_STYLES[role.name] ?? 'bg-muted text-muted-foreground border-border'}`}>
                                                {role.is_system ? 'Core Hotel Role' : 'Custom Role'}
                                            </span>
                                        </DataTd>

                                        <DataTd align="center">
                                            <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/30 px-2.5 py-1 text-xs font-medium text-foreground">
                                                <Users className="size-3 text-muted-foreground" />
                                                {role.users_count} {role.users_count === 1 ? 'user' : 'users'}
                                            </span>
                                        </DataTd>

                                        <DataTd align="center">
                                            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-mono font-medium text-emerald-800 dark:text-emerald-300">
                                                <KeyRound className="size-3" />
                                                {role.permissions_count} / {totalPermissionsCount}
                                            </span>
                                        </DataTd>

                                        <DataTd align="right">
                                            <div className="flex justify-end gap-2">
                                                {canUpdate && (
                                                    <Button variant="outline" size="sm" asChild>
                                                        <Link href={`/roles/${role.id}/edit`} className="gap-1.5">
                                                            <Edit3 className="size-3.5" />
                                                            Configure
                                                        </Link>
                                                    </Button>
                                                )}

                                                {canDelete && !role.is_system && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setRoleToDelete(role);
                                                            setIsDeleteDialogOpen(true);
                                                        }}
                                                        className="text-destructive hover:bg-destructive/10"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </DataTd>
                                    </DataRow>
                                ))}
                            </tbody>
                        </DataTable>
                    </div>
                </Panel>
            </PageShell>

            {/* Delete Custom Role Confirmation Dialog */}
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl">Delete Custom Role</DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground">
                            Are you sure you want to delete role <strong className="text-foreground">{roleToDelete?.label}</strong> ({roleToDelete?.name})?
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
