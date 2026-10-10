import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Edit3,
    Eye,
    Filter,
    Loader2,
    Mail,
    MoreHorizontal,
    Plus,
    RotateCcw,
    Search,
    Shield,
    Trash2,
    UserCheck,
    UserX,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import StaffController, {
    create,
    edit,
    index,
} from '@/actions/App/Http/Controllers/StaffController';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/empty-state';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatRoleLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { StaffRole, StaffUser } from '@/types';

type Props = {
    staff: PaginatedStaff;
    filters: StaffFilters;
    canCreate?: boolean;
    canUpdate?: boolean;
    canDelete?: boolean;
    canDisable?: boolean;
};

type StaffFilters = {
    search?: string;
    role?: string;
    status?: string;
};

type PaginatedStaff = {
    data: StaffUser[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    total: number;
    from?: number;
    to?: number;
    per_page?: number;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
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

export default function StaffIndex({
    staff,
    filters,
    canCreate = false,
    canUpdate = false,
    canDelete = false,
    canDisable = false,
}: Props) {
    const { auth } = usePage().props;
    const currentUserRole = auth.user.role as StaffRole;
    const isSuperAdmin = currentUserRole === 'super_admin';

    const [search, setSearch] = useState(filters.search ?? '');
    const [isSearching, setIsSearching] = useState(false);
    const [togglingId, setTogglingId] = useState<number | null>(null);
    const [userToDelete, setUserToDelete] = useState<StaffUser | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Track active filter count
    const hasActiveFilters = Boolean(
        filters.search || (filters.role && filters.role !== 'all') || (filters.status && filters.status !== 'all'),
    );

    // Identify duplicate-looking names for administrative disambiguation
    const duplicateNameCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        staff.data.forEach((member) => {
            const norm = member.name.trim().toLowerCase();
            counts[norm] = (counts[norm] ?? 0) + 1;
        });
        return counts;
    }, [staff.data]);

    function applyFilters(overrides: Partial<StaffFilters>) {
        setIsSearching(true);

        const params: Record<string, string> = {};
        const merged = { ...filters, ...overrides };

        if (merged.search && merged.search.trim() !== '') {
            params.search = merged.search.trim();
        }
        if (merged.role && merged.role !== 'all') {
            params.role = merged.role;
        }
        if (merged.status && merged.status !== 'all') {
            params.status = merged.status;
        }

        router.get(
            index.url({ query: params }),
            {},
            {
                preserveState: true,
                replace: true,
                onFinish: () => setIsSearching(false),
            },
        );
    }

    function resetFilters() {
        setSearch('');
        setIsSearching(true);
        router.get(
            index.url(),
            {},
            {
                preserveState: true,
                replace: true,
                onFinish: () => setIsSearching(false),
            },
        );
    }

    function canEdit(member: StaffUser): boolean {
        if (!canUpdate && !isSuperAdmin) {
            return false;
        }
        if (member.role === 'super_admin' && !isSuperAdmin) {
            return false;
        }
        return auth.user.id !== member.id;
    }

    function canToggle(member: StaffUser): boolean {
        if (!canDisable && !isSuperAdmin) {
            return false;
        }
        if (member.role === 'super_admin' && !isSuperAdmin) {
            return false;
        }
        return auth.user.id !== member.id;
    }

    function canDeleteMember(member: StaffUser): boolean {
        if (!canDelete && !isSuperAdmin) {
            return false;
        }
        if (member.role === 'super_admin' && !isSuperAdmin) {
            return false;
        }
        return auth.user.id !== member.id;
    }

    function handleToggleStatus(member: StaffUser) {
        setTogglingId(member.id);
        router.patch(
            `/staff/${member.id}/status`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setTogglingId(null),
            },
        );
    }

    function handleDeleteUser() {
        if (!userToDelete) return;
        setIsDeleting(true);
        router.delete(`/staff/${userToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setIsDeleting(false);
                setIsDeleteDialogOpen(false);
                setUserToDelete(null);
            },
        });
    }

    return (
        <>
            <Head title="Staff & Users - Grandview Hotel & Suites" />

            <PageShell>
                <div className="flex flex-col gap-6">
                    {/* Page Header */}
                    <Heading
                        eyebrow="Administration"
                        title="Staff & User Management"
                        description="Oversee hotel operations staff, administrative permissions, and account lifecycle."
                        actions={
                            canCreate || isSuperAdmin ? (
                                <Button
                                    asChild
                                    className="h-9 gap-1.5 bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-xs"
                                >
                                    <Link href={create()}>
                                        <Plus className="size-4" />
                                        <span>Add Staff</span>
                                    </Link>
                                </Button>
                            ) : undefined
                        }
                    />

                    {/* Search and Filter Toolbar */}
                    <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
                        <form
                            className="flex flex-col gap-3 lg:flex-row lg:items-center"
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters({ search });
                            }}
                        >
                            {/* Search Input */}
                            <div className="relative min-w-0 flex-1">
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    name="search"
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search staff by name or email address..."
                                    className="h-10 pl-9 pr-9 text-xs sm:text-sm bg-card"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearch('');
                                            applyFilters({ search: '' });
                                        }}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                        title="Clear search input"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Filters Row */}
                            <div className="flex flex-wrap items-center gap-2.5">
                                {/* Role Dropdown */}
                                <Select
                                    value={filters.role ?? 'all'}
                                    onValueChange={(value) =>
                                        applyFilters({
                                            role: value === 'all' ? undefined : value,
                                        })
                                    }
                                >
                                    <SelectTrigger className="h-10 w-full sm:w-44 text-xs sm:text-sm bg-card">
                                        <SelectValue placeholder="All roles" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All roles</SelectItem>
                                        <SelectItem value="super_admin">Super Admin</SelectItem>
                                        <SelectItem value="admin">Admin</SelectItem>
                                        <SelectItem value="manager">Manager</SelectItem>
                                        <SelectItem value="front_desk">Front Desk</SelectItem>
                                        <SelectItem value="housekeeping">Housekeeping</SelectItem>
                                        <SelectItem value="finance">Finance</SelectItem>
                                        <SelectItem value="customer">Customer</SelectItem>
                                    </SelectContent>
                                </Select>

                                {/* Status Dropdown */}
                                <Select
                                    value={filters.status ?? 'all'}
                                    onValueChange={(value) =>
                                        applyFilters({
                                            status: value === 'all' ? undefined : value,
                                        })
                                    }
                                >
                                    <SelectTrigger className="h-10 w-full sm:w-36 text-xs sm:text-sm bg-card">
                                        <SelectValue placeholder="All status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All status</SelectItem>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>

                                {/* Action Buttons */}
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={isSearching}
                                    className="h-10 gap-1.5 px-4 text-xs sm:text-sm"
                                >
                                    {isSearching ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                        <Filter className="size-3.5" />
                                    )}
                                    <span>Filter</span>
                                </Button>

                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={resetFilters}
                                        disabled={isSearching}
                                        className="h-10 gap-1.5 px-3 text-xs sm:text-sm text-muted-foreground hover:text-foreground"
                                        title="Reset all search filters"
                                    >
                                        <RotateCcw className="size-3.5" />
                                        <span className="hidden sm:inline">Reset</span>
                                    </Button>
                                )}
                            </div>
                        </form>
                    </div>

                    {/* Staff Records Table Container */}
                    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                        {/* Table Header Bar */}
                        <div className="flex flex-col gap-2 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2">
                                <Users className="size-4 text-brand-burgundy dark:text-brand-gold-text" />
                                <h2 className="font-serif text-base font-semibold text-foreground">
                                    Staff Directory
                                </h2>
                                <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                                    {staff.total} {staff.total === 1 ? 'account' : 'accounts'}
                                </span>
                            </div>

                            {hasActiveFilters && (
                                <span className="text-xs text-muted-foreground">
                                    Showing filtered results matching your criteria
                                </span>
                            )}
                        </div>

                        {/* Content Area */}
                        <div className={cn('transition-opacity duration-150', isSearching && 'opacity-60 pointer-events-none')}>
                            {staff.data.length === 0 ? (
                                <div className="p-8">
                                    <EmptyState
                                        title="No staff accounts found"
                                        description={
                                            hasActiveFilters
                                                ? 'No staff accounts match your current filter parameters. Try adjusting or resetting your search.'
                                                : 'There are currently no staff accounts registered in the management system.'
                                        }
                                        action={
                                            hasActiveFilters ? (
                                                <Button variant="outline" onClick={resetFilters} className="gap-1.5">
                                                    <RotateCcw className="size-3.5" />
                                                    Reset Filters
                                                </Button>
                                            ) : (
                                                canCreate && (
                                                    <Button asChild className="bg-brand-burgundy text-white hover:bg-brand-burgundy/90">
                                                        <Link href={create()}>Add Staff Member</Link>
                                                    </Button>
                                                )
                                            )
                                        }
                                    />
                                </div>
                            ) : (
                                <>
                                    {/* Desktop & Tablet Table */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead className="border-b border-border/80 bg-muted/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                <tr>
                                                    <th scope="col" className="px-5 py-3.5 min-w-[240px]">
                                                        Staff Member
                                                    </th>
                                                    <th scope="col" className="px-5 py-3.5 min-w-[200px]">
                                                        Email Address
                                                    </th>
                                                    <th scope="col" className="px-5 py-3.5 min-w-[140px]">
                                                        Role
                                                    </th>
                                                    <th scope="col" className="px-5 py-3.5 min-w-[120px]">
                                                        Status
                                                    </th>
                                                    <th scope="col" className="px-5 py-3.5 text-right min-w-[150px]">
                                                        Actions
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border/60">
                                                {staff.data.map((member) => {
                                                    const isDuplicateName =
                                                        duplicateNameCounts[member.name.trim().toLowerCase()] > 1;

                                                    return (
                                                        <tr
                                                            key={member.id}
                                                            className="transition-colors hover:bg-muted/20"
                                                        >
                                                            {/* Name & Avatar */}
                                                            <td className="px-5 py-3.5">
                                                                <div className="flex items-center gap-3">
                                                                    {member.avatar ? (
                                                                        <img
                                                                            src={member.avatar}
                                                                            alt={member.name}
                                                                            className="size-9 shrink-0 rounded-lg border border-border object-cover shadow-2xs"
                                                                        />
                                                                    ) : (
                                                                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand-burgundy/25 bg-brand-burgundy/10 font-serif text-sm font-bold text-brand-burgundy dark:bg-brand-burgundy/20 shadow-2xs">
                                                                            {member.name.charAt(0).toUpperCase()}
                                                                        </div>
                                                                    )}

                                                                    <div className="min-w-0">
                                                                        <div className="flex items-center gap-2">
                                                                            <Link
                                                                                href={`/staff/${member.id}`}
                                                                                className="font-serif text-base font-semibold text-foreground hover:text-brand-burgundy dark:hover:text-brand-gold-text truncate transition-colors"
                                                                            >
                                                                                {member.name}
                                                                            </Link>

                                                                            {member.id === auth.user.id && (
                                                                                <span className="inline-flex items-center rounded border border-brand-burgundy/30 bg-brand-burgundy/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-brand-burgundy dark:text-rose-300">
                                                                                    YOU
                                                                                </span>
                                                                            )}
                                                                        </div>

                                                                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                                                                            <span className="font-mono text-[11px] text-muted-foreground/75">
                                                                                #{member.id}
                                                                            </span>

                                                                            {isDuplicateName && (
                                                                                <span
                                                                                    className="inline-flex items-center rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.2 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                                                                                    title={`Another account exists with this name. Distinguished by email and ID #${member.id}.`}
                                                                                >
                                                                                    Similar Name
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </td>

                                                            {/* Email */}
                                                            <td className="px-5 py-3.5">
                                                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                                    <Mail className="size-3.5 shrink-0 text-muted-foreground/60" />
                                                                    <span
                                                                        className="truncate max-w-[220px] font-medium text-foreground/90"
                                                                        title={member.email}
                                                                    >
                                                                        {member.email}
                                                                    </span>
                                                                </div>
                                                            </td>

                                                            {/* Role Badge */}
                                                            <td className="px-5 py-3.5">
                                                                <span
                                                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${ROLE_STYLES[member.role] ?? 'bg-muted text-muted-foreground'}`}
                                                                >
                                                                    <Shield className="size-2.5" />
                                                                    {formatRoleLabel(member.role)}
                                                                </span>
                                                            </td>

                                                            {/* Status */}
                                                            <td className="px-5 py-3.5">
                                                                {member.is_active ? (
                                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                                                        <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                                        Active
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                                                        <span className="size-1.5 rounded-full bg-muted-foreground" />
                                                                        Inactive
                                                                    </span>
                                                                )}
                                                            </td>

                                                            {/* Actions Column */}
                                                            <td className="px-5 py-3.5 text-right">
                                                                <div className="flex items-center justify-end gap-1">
                                                                    {/* Quick View Button */}
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        asChild
                                                                        className="h-8 px-2 text-xs font-medium gap-1 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                                                        title="View profile details"
                                                                    >
                                                                        <Link href={`/staff/${member.id}`}>
                                                                            <Eye className="size-3.5" />
                                                                            <span>View</span>
                                                                        </Link>
                                                                    </Button>

                                                                    {/* Quick Edit Button */}
                                                                    {canEdit(member) && (
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="sm"
                                                                            asChild
                                                                            className="h-8 px-2 text-xs font-medium gap-1 text-muted-foreground hover:text-brand-burgundy hover:bg-brand-burgundy/10"
                                                                            title="Edit staff member"
                                                                        >
                                                                            <Link href={edit(member)}>
                                                                                <Edit3 className="size-3.5" />
                                                                                <span>Edit</span>
                                                                            </Link>
                                                                        </Button>
                                                                    )}

                                                                    {/* Secondary Actions Menu */}
                                                                    {(canToggle(member) || canDeleteMember(member)) && (
                                                                        <DropdownMenu>
                                                                            <DropdownMenuTrigger asChild>
                                                                                <Button
                                                                                    variant="ghost"
                                                                                    size="sm"
                                                                                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
                                                                                    aria-label={`More operations for ${member.name}`}
                                                                                >
                                                                                    <MoreHorizontal className="size-4" />
                                                                                </Button>
                                                                            </DropdownMenuTrigger>
                                                                            <DropdownMenuContent align="end" className="w-48">
                                                                                <DropdownMenuItem asChild>
                                                                                    <Link href={`/staff/${member.id}`} className="gap-2 cursor-pointer">
                                                                                        <Eye className="size-3.5 text-muted-foreground" />
                                                                                        <span>View Profile</span>
                                                                                    </Link>
                                                                                </DropdownMenuItem>

                                                                                {canEdit(member) && (
                                                                                    <DropdownMenuItem asChild>
                                                                                        <Link href={edit(member)} className="gap-2 cursor-pointer">
                                                                                            <Edit3 className="size-3.5 text-muted-foreground" />
                                                                                            <span>Edit Account</span>
                                                                                        </Link>
                                                                                    </DropdownMenuItem>
                                                                                )}

                                                                                {canToggle(member) && (
                                                                                    <>
                                                                                        <DropdownMenuSeparator />
                                                                                        <DropdownMenuItem
                                                                                            onClick={() => handleToggleStatus(member)}
                                                                                            disabled={togglingId === member.id}
                                                                                            className="gap-2 cursor-pointer"
                                                                                        >
                                                                                            {member.is_active ? (
                                                                                                <>
                                                                                                    <UserX className="size-3.5 text-amber-600 dark:text-amber-400" />
                                                                                                    <span>Deactivate Account</span>
                                                                                                </>
                                                                                            ) : (
                                                                                                <>
                                                                                                    <UserCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                                                                    <span>Reactivate Account</span>
                                                                                                </>
                                                                                            )}
                                                                                        </DropdownMenuItem>
                                                                                    </>
                                                                                )}

                                                                                {canDeleteMember(member) && (
                                                                                    <>
                                                                                        <DropdownMenuSeparator />
                                                                                        <DropdownMenuItem
                                                                                            onClick={() => {
                                                                                                setUserToDelete(member);
                                                                                                setIsDeleteDialogOpen(true);
                                                                                            }}
                                                                                            className="gap-2 text-destructive focus:text-destructive cursor-pointer"
                                                                                        >
                                                                                            <Trash2 className="size-3.5" />
                                                                                            <span>Delete User</span>
                                                                                        </DropdownMenuItem>
                                                                                    </>
                                                                                )}
                                                                            </DropdownMenuContent>
                                                                        </DropdownMenu>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile Cards View */}
                                    <div className="grid gap-3 p-4 md:hidden">
                                        {staff.data.map((member) => (
                                            <article
                                                key={member.id}
                                                className="rounded-xl border border-border bg-card p-4 shadow-2xs"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand-burgundy/25 bg-brand-burgundy/10 font-serif text-sm font-bold text-brand-burgundy dark:bg-brand-burgundy/20">
                                                            {member.name.charAt(0).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <Link
                                                                href={`/staff/${member.id}`}
                                                                className="font-serif text-base font-semibold text-foreground hover:text-brand-burgundy"
                                                            >
                                                                {member.name}
                                                            </Link>
                                                            {member.id === auth.user.id && (
                                                                <span className="ml-1.5 inline-flex items-center rounded border border-brand-burgundy/30 bg-brand-burgundy/10 px-1 py-0.2 text-[9px] font-bold uppercase tracking-wider text-brand-burgundy">
                                                                    YOU
                                                                </span>
                                                            )}
                                                            <p className="font-mono text-[10px] text-muted-foreground">
                                                                #{member.id}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {member.is_active ? (
                                                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                                            <span className="size-1.5 rounded-full bg-emerald-500" />
                                                            Active
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                                                            <span className="size-1.5 rounded-full bg-muted-foreground" />
                                                            Inactive
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="mt-3 grid gap-1.5 text-xs text-muted-foreground">
                                                    <div className="flex items-center gap-1.5">
                                                        <Mail className="size-3.5 shrink-0" />
                                                        <span className="truncate">{member.email}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        <Shield className="size-3.5 shrink-0" />
                                                        <span
                                                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${ROLE_STYLES[member.role] ?? 'bg-muted'}`}
                                                        >
                                                            {formatRoleLabel(member.role)}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="mt-4 flex items-center justify-between border-t border-border/80 pt-3">
                                                    <Button variant="outline" size="sm" asChild className="h-8 gap-1 text-xs">
                                                        <Link href={`/staff/${member.id}`}>
                                                            <Eye className="size-3.5" />
                                                            View
                                                        </Link>
                                                    </Button>

                                                    <div className="flex items-center gap-1.5">
                                                        {canEdit(member) && (
                                                            <Button variant="outline" size="sm" asChild className="h-8 gap-1 text-xs">
                                                                <Link href={edit(member)}>
                                                                    <Edit3 className="size-3.5" />
                                                                    Edit
                                                                </Link>
                                                            </Button>
                                                        )}

                                                        {(canToggle(member) || canDeleteMember(member)) && (
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button variant="outline" size="sm" className="h-8 w-8 p-0">
                                                                        <MoreHorizontal className="size-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end" className="w-48">
                                                                    {canToggle(member) && (
                                                                        <DropdownMenuItem
                                                                            onClick={() => handleToggleStatus(member)}
                                                                            disabled={togglingId === member.id}
                                                                            className="gap-2 cursor-pointer"
                                                                        >
                                                                            {member.is_active ? (
                                                                                <>
                                                                                    <UserX className="size-3.5 text-amber-600" />
                                                                                    <span>Deactivate</span>
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <UserCheck className="size-3.5 text-emerald-600" />
                                                                                    <span>Reactivate</span>
                                                                                </>
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                    )}
                                                                    {canDeleteMember(member) && (
                                                                        <>
                                                                            <DropdownMenuSeparator />
                                                                            <DropdownMenuItem
                                                                                onClick={() => {
                                                                                    setUserToDelete(member);
                                                                                    setIsDeleteDialogOpen(true);
                                                                                }}
                                                                                className="gap-2 text-destructive cursor-pointer"
                                                                            >
                                                                                <Trash2 className="size-3.5" />
                                                                                <span>Delete User</span>
                                                                            </DropdownMenuItem>
                                                                        </>
                                                                    )}
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        )}
                                                    </div>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Integrated Pagination Footer */}
                        {staff.total > 0 && (
                            <div className="flex flex-col gap-3 border-t border-border/80 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between bg-muted/20">
                                <div className="text-xs text-muted-foreground">
                                    {staff.from && staff.to ? (
                                        <span>
                                            Showing{' '}
                                            <strong className="font-semibold text-foreground">{staff.from}</strong> to{' '}
                                            <strong className="font-semibold text-foreground">{staff.to}</strong> of{' '}
                                            <strong className="font-semibold text-foreground">{staff.total}</strong> accounts
                                        </span>
                                    ) : (
                                        <span>Total: {staff.total} accounts</span>
                                    )}
                                </div>

                                {staff.last_page > 1 && (() => {
                                    const prevUrl = staff.links[0]?.url;
                                    const nextUrl = staff.links[staff.links.length - 1]?.url;

                                    return (
                                        <div className="flex items-center gap-1.5 self-center sm:self-auto">
                                            {/* Prev Button */}
                                            {prevUrl ? (
                                                <Button variant="outline" size="sm" asChild className="h-8 gap-1 px-2.5 text-xs">
                                                    <Link
                                                        href={prevUrl}
                                                        preserveScroll
                                                        preserveState
                                                        aria-label="Previous page"
                                                    >
                                                        <ChevronLeft className="size-3.5" />
                                                        <span className="hidden sm:inline">Previous</span>
                                                    </Link>
                                                </Button>
                                            ) : (
                                                <Button variant="outline" size="sm" disabled className="h-8 gap-1 px-2.5 text-xs opacity-50">
                                                    <ChevronLeft className="size-3.5" />
                                                    <span className="hidden sm:inline">Previous</span>
                                                </Button>
                                            )}

                                            {/* Numbered Page Links */}
                                            <div className="hidden sm:flex items-center gap-1">
                                                {staff.links.slice(1, -1).map((link, idx) => {
                                                    if (link.label === '...') {
                                                        return (
                                                            <span key={`dots-${idx}`} className="px-2 text-xs text-muted-foreground">
                                                                &hellip;
                                                            </span>
                                                        );
                                                    }

                                                    return link.url ? (
                                                        <Button
                                                            key={`page-${link.label}`}
                                                            variant={link.active ? 'default' : 'outline'}
                                                            size="sm"
                                                            asChild
                                                            className={cn(
                                                                'h-8 w-8 p-0 text-xs',
                                                                link.active &&
                                                                    'bg-brand-burgundy text-white hover:bg-brand-burgundy/90 pointer-events-none',
                                                            )}
                                                        >
                                                            <Link href={link.url} preserveScroll preserveState>
                                                                {link.label}
                                                            </Link>
                                                        </Button>
                                                    ) : (
                                                        <span
                                                            key={`page-${idx}`}
                                                            className="inline-flex h-8 w-8 items-center justify-center text-xs text-muted-foreground"
                                                        >
                                                            {link.label}
                                                        </span>
                                                    );
                                                })}
                                            </div>

                                            {/* Next Button */}
                                            {nextUrl ? (
                                                <Button variant="outline" size="sm" asChild className="h-8 gap-1 px-2.5 text-xs">
                                                    <Link
                                                        href={nextUrl}
                                                        preserveScroll
                                                        preserveState
                                                        aria-label="Next page"
                                                    >
                                                        <span className="hidden sm:inline">Next</span>
                                                        <ChevronRight className="size-3.5" />
                                                    </Link>
                                                </Button>
                                            ) : (
                                                <Button variant="outline" size="sm" disabled className="h-8 gap-1 px-2.5 text-xs opacity-50">
                                                    <span className="hidden sm:inline">Next</span>
                                                    <ChevronRight className="size-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    );
                                })()}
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
                            Are you sure you want to permanently delete user{' '}
                            <strong className="text-foreground">{userToDelete?.name}</strong> (
                            {userToDelete?.email}, ID #{userToDelete?.id})? This operation will revoke all assigned
                            roles and access. This action cannot be undone.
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
                            onClick={handleDeleteUser}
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

StaffIndex.layout = {
    breadcrumbs: [{ title: 'Staff', href: StaffController.index() }],
};
