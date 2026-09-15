import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import StaffController, {
    create,
    edit,
    index,
} from '@/actions/App/Http/Controllers/StaffController';
import {
    DataRow,
    DataTable,
    DataTableHead,
    DataTd,
    DataTh,
    Panel,
} from '@/components/data-table';
import { EmptyState, TableSkeleton } from '@/components/empty-state';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { StaffRole, StaffUser } from '@/types';

type Props = {
    staff: PaginatedStaff;
    filters: StaffFilters;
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
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

const ROLE_LABELS: Record<StaffRole, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin / Manager',
    customer: 'Customer',
};

const ROLE_STYLES: Record<StaffRole, string> = {
    super_admin: 'bg-brand-burgundy/10 text-brand-burgundy border-brand-burgundy/20',
    admin: 'bg-brand-navy/10 text-brand-navy border-brand-navy/20',
    customer: 'bg-[#C8A96B]/15 text-[#7A5B13] border-[#C8A96B]/35',
};

export default function StaffIndex({ staff, filters }: Props) {
    const { auth } = usePage().props;
    const currentUserRole = auth.user.role as StaffRole;
    const isSuperAdmin = currentUserRole === 'super_admin';

    const [search, setSearch] = useState(filters.search ?? '');
    const [isSearching, setIsSearching] = useState(false);

    function applyFilters(overrides: Partial<StaffFilters>) {
        setIsSearching(true);

        const params: Record<string, string> = {};
        const merged = { ...filters, ...overrides };

        if (merged.search) {
            params.search = merged.search;
        }
        if (merged.role) {
            params.role = merged.role;
        }
        if (merged.status) {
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

    function canEdit(member: StaffUser): boolean {
        if (isSuperAdmin) {
            return auth.user.id !== member.id;
        }

        return false;
    }

    function canToggle(member: StaffUser): boolean {
        if (isSuperAdmin) {
            return auth.user.id !== member.id;
        }

        return false;
    }

    return (
        <>
            <Head title="Staff" />
            <PageShell>
                <Heading
                    eyebrow="Administration"
                    title="Staff / Users"
                    description="Staff accounts, roles, and account access across the hotel operations team."
                    actions={
                        <Button asChild>
                            <Link href={create()}>
                                <Plus className="size-4" />
                                Add Staff
                            </Link>
                        </Button>
                    }
                />

                <form
                    className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:flex-row sm:items-center"
                    onSubmit={(e) => {
                        e.preventDefault();
                        applyFilters({ search: search.trim() });
                    }}
                >
                    <label className="relative block min-w-0 flex-1">
                        <span className="sr-only">Search staff</span>
                        <Search className="absolute top-3 left-3.5 size-4 text-muted-foreground" />
                        <Input
                            name="search"
                            className="pl-10"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by name or email..."
                        />
                    </label>

                    <Select
                        value={filters.role ?? 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                role: value === 'all' ? undefined : value,
                            })
                        }
                    >
                        <SelectTrigger className="w-full sm:w-40">
                            <SelectValue placeholder="All roles" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All roles</SelectItem>
                            {isSuperAdmin && (
                                <>
                                    <SelectItem value="super_admin">Super Admin</SelectItem>
                                    <SelectItem value="admin">Admin / Manager</SelectItem>
                                    <SelectItem value="customer">Customer</SelectItem>
                                </>
                            )}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.status ?? 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                status: value === 'all' ? undefined : value,
                            })
                        }
                    >
                        <SelectTrigger className="w-full sm:w-36">
                            <SelectValue placeholder="All status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All status</SelectItem>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                    </Select>

                    <Button type="submit" variant="outline">
                        Search
                    </Button>
                </form>

                {isSearching ? (
                    <TableSkeleton />
                ) : staff.data.length === 0 ? (
                    <EmptyState
                        title="No staff found"
                        description="Try a different search, filter, or add a staff member."
                        action={
                            <Button asChild>
                                <Link href={create()}>Add staff member</Link>
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <div className="hidden overflow-x-auto md:block">
                            <DataTable minWidthClass="min-w-[760px]">
                                <DataTableHead>
                                    <DataTh>Name</DataTh>
                                    <DataTh>Email</DataTh>
                                    <DataTh>Role</DataTh>
                                    <DataTh>Status</DataTh>
                                    {(isSuperAdmin || staff.data.some((member) => canEdit(member) || canToggle(member))) && <DataTh align="right">Actions</DataTh>}
                                </DataTableHead>
                                <tbody>
                                    {staff.data.map((member) => (
                                        <DataRow key={member.id}>
                                            <DataTd>
                                                <div className="min-w-0">
                                                    <Link
                                                        href={canEdit(member) ? edit(member) : '#'}
                                                        className={canEdit(member) ? 'font-serif text-xl text-foreground hover:text-brand-burgundy' : 'font-serif text-xl text-foreground'}
                                                    >
                                                        {member.name}
                                                    </Link>
                                                    {member.id === auth.user.id && (
                                                        <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                                                            You
                                                        </div>
                                                    )}
                                                </div>
                                            </DataTd>
                                            <DataTd className="text-muted-foreground">{member.email}</DataTd>
                                            <DataTd>
                                                <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-[0.08em] uppercase ${ROLE_STYLES[member.role]}`}>
                                                    {ROLE_LABELS[member.role]}
                                                </span>
                                            </DataTd>
                                            <DataTd>
                                                <span className={member.is_active ? 'inline-flex items-center gap-2 text-brand-success' : 'inline-flex items-center gap-2 text-muted-foreground'}>
                                                    <span className={member.is_active ? 'size-1.5 rounded-full bg-brand-success' : 'size-1.5 rounded-full bg-muted-foreground'} aria-hidden="true" />
                                                    {member.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </DataTd>
                                            <DataTd align="right">
                                                {(canToggle(member) || canEdit(member)) && (
                                                    <div className="flex flex-wrap justify-end gap-2">
                                                        {canToggle(member) && (
                                                            <Form {...StaffController.toggleStatus.form(member.id)}>
                                                                <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
                                                                    {member.is_active ? 'Deactivate' : 'Reactivate'}
                                                                </Button>
                                                            </Form>
                                                        )}
                                                        {canEdit(member) && (
                                                            <Button variant="ghost" size="sm" asChild>
                                                                <Link href={edit(member)}>Edit</Link>
                                                            </Button>
                                                        )}
                                                    </div>
                                                )}
                                            </DataTd>
                                        </DataRow>
                                    ))}
                                </tbody>
                            </DataTable>
                        </div>

                        <div className="grid gap-3 md:hidden">
                            {staff.data.map((member) => (
                                <article key={member.id} className="rounded-2xl border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <Link
                                                href={canEdit(member) ? edit(member) : '#'}
                                                className={canEdit(member) ? 'font-serif text-2xl text-foreground hover:text-brand-burgundy' : 'font-serif text-2xl text-foreground'}
                                            >
                                                {member.name}
                                            </Link>
                                            {member.id === auth.user.id && (
                                                <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">You</p>
                                            )}
                                        </div>
                                        <span className={member.is_active ? 'inline-flex items-center gap-2 text-sm text-brand-success' : 'inline-flex items-center gap-2 text-sm text-muted-foreground'}>
                                            <span className={member.is_active ? 'size-1.5 rounded-full bg-brand-success' : 'size-1.5 rounded-full bg-muted-foreground'} aria-hidden="true" />
                                            {member.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </div>

                                    <dl className="mt-4 grid gap-3 text-sm">
                                        <div>
                                            <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Email</dt>
                                            <dd className="mt-1 break-all text-foreground">{member.email}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Role</dt>
                                            <dd className="mt-1">
                                                <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-[0.08em] uppercase ${ROLE_STYLES[member.role]}`}>
                                                    {ROLE_LABELS[member.role]}
                                                </span>
                                            </dd>
                                        </div>
                                    </dl>

                                    {(canToggle(member) || canEdit(member)) && (
                                        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                                            {canToggle(member) && (
                                                <Form {...StaffController.toggleStatus.form(member.id)}>
                                                    <Button type="submit" variant="outline" size="sm">
                                                        {member.is_active ? 'Deactivate' : 'Reactivate'}
                                                    </Button>
                                                </Form>
                                            )}
                                            {canEdit(member) && (
                                                <Button variant="default" size="sm" asChild>
                                                    <Link href={edit(member)}>Edit member</Link>
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </article>
                            ))}
                        </div>
                    </>
                )}

                {staff.last_page > 1 && (
                    <div className="flex items-center justify-between gap-4 text-sm">
                        <span className="text-muted-foreground">
                            Showing page {staff.current_page} of {staff.last_page}
                        </span>
                        <div className="flex items-center gap-2">
                            {staff.links.map((link, i) =>
                                i === 0 || i === staff.links.length - 1
                                    ? link.url && (
                                          <Button key={link.label} variant="outline" size="icon" asChild>
                                              <Link href={link.url} aria-label={i === 0 ? 'Previous page' : 'Next page'}>
                                                  {i === 0 ? <ChevronLeft /> : <ChevronRight />}
                                              </Link>
                                          </Button>
                                      )
                                    : null,
                            )}
                        </div>
                    </div>
                )}
            </PageShell>
        </>
    );
}

StaffIndex.layout = {
    breadcrumbs: [{ title: 'Staff', href: StaffController.index() }],
};
