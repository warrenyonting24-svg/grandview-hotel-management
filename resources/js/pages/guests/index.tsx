import { Form, Head, Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import GuestController, {
    create,
    edit,
    index,
} from '@/actions/App/Http/Controllers/GuestController';
import {
    DataRow,
    DataTable,
    DataTableHead,
    DataTd,
    DataTh,
} from '@/components/data-table';
import { EmptyState, TableSkeleton } from '@/components/empty-state';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { titleize } from '@/lib/format';
import type { Guest } from '@/types';

type Props = {
    guests: PaginatedGuests;
    filters: GuestFilters;
    canManage: boolean;
    canToggleStatus: boolean;
};

type GuestFilters = {
    search?: string;
};

type PaginatedGuests = {
    data: Guest[];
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

function identification(guest: Guest): string {
    if (!guest.id_type && !guest.id_number) {
        return '—';
    }

    const type = guest.id_type ? titleize(guest.id_type) : 'ID';

    return guest.id_number ? `${type} ${guest.id_number}` : type;
}

export default function Guests({
    guests,
    filters,
    canManage,
    canToggleStatus,
}: Props) {
    const [isSearching, setIsSearching] = useState(false);

    function applySearch(search: string) {
        setIsSearching(true);

        router.get(
            index.url({
                query: search === '' ? {} : { search },
            }),
            {},
            {
                preserveState: true,
                replace: true,
                onFinish: () => setIsSearching(false),
            },
        );
    }

    return (
        <>
            <Head title="Guests" />
            <PageShell>
                <Heading
                    eyebrow="Guest Registry"
                    title="Guests"
                    description="Guest profiles, identification records, and stay history."
                    actions={
                        canManage ? (
                            <Button asChild>
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    Add Guest
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <form
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:flex-row sm:items-center"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const search = new FormData(event.currentTarget).get('search');
                        applySearch(typeof search === 'string' ? search.trim() : '');
                    }}
                >
                    <label className="relative block min-w-0 flex-1">
                        <span className="sr-only">Search guests</span>
                        <Search className="absolute top-3 left-3.5 size-4 text-muted-foreground" />
                        <Input
                            name="search"
                            className="pl-10"
                            defaultValue={filters.search ?? ''}
                            placeholder="Search guests..."
                        />
                    </label>
                    <Button type="submit" variant="outline">
                        Search
                    </Button>
                </form>

                {isSearching ? (
                    <TableSkeleton />
                ) : guests.data.length === 0 ? (
                    <EmptyState
                        title="No guests found"
                        description={
                            canManage
                                ? 'Add a guest profile, or try a different search.'
                                : 'Try a different search.'
                        }
                        action={
                            canManage ? (
                                <Button asChild>
                                    <Link href={create()}>Add guest</Link>
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <>
                    <div className="hidden overflow-x-auto rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)] md:block">
                    <DataTable minWidthClass="min-w-[760px]">
                        <DataTableHead>
                            <DataTh>Guest</DataTh>
                            <DataTh>Email</DataTh>
                            <DataTh>Phone</DataTh>
                            <DataTh>Identification</DataTh>
                            <DataTh>Status</DataTh>
                            {(canManage || canToggleStatus) && <DataTh />}
                        </DataTableHead>
                        <tbody>
                            {guests.data.map((guest) => (
                                <DataRow key={guest.id}>
                                    <DataTd>
                                        <Link href={edit(guest)} className="font-serif text-xl text-foreground hover:text-brand-burgundy">
                                            {guest.first_name} {guest.last_name}
                                        </Link>
                                    </DataTd>
                                    <DataTd>
                                        <span className="text-foreground">{guest.email ?? '—'}</span>
                                    </DataTd>
                                    <DataTd><span className="text-foreground">{guest.phone ?? '—'}</span></DataTd>
                                    <DataTd className="text-muted-foreground">{identification(guest)}</DataTd>
                                    <DataTd>
                                        <span className={guest.is_active ? 'inline-flex items-center gap-2 text-brand-success' : 'inline-flex items-center gap-2 text-muted-foreground'}>
                                            <span className={guest.is_active ? 'size-1.5 rounded-full bg-brand-success' : 'size-1.5 rounded-full bg-muted-foreground/60'} aria-hidden="true" />
                                            {guest.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </DataTd>
                                    {(canManage || canToggleStatus) && (
                                        <DataTd>
                                            <div className="flex flex-wrap items-center justify-end gap-2">
                                                {canToggleStatus && (
                                                    <Form {...GuestController.updateStatus.form(guest.id)}>
                                                        <input
                                                            type="hidden"
                                                            name="is_active"
                                                            value={guest.is_active ? '0' : '1'}
                                                        />
                                                        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
                                                            {guest.is_active ? 'Deactivate' : 'Reactivate'}
                                                        </Button>
                                                    </Form>
                                                )}
                                                {canManage && (
                                                    <Button variant="ghost" size="sm" asChild>
                                                        <Link href={edit(guest)}>Edit</Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </DataTd>
                                    )}
                                </DataRow>
                            ))}
                        </tbody>
                    </DataTable>
                    </div>
                    <div className="grid gap-3 md:hidden">
                        {guests.data.map((guest) => (
                            <article key={guest.id} className="rounded-lg border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                                <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                                    <div className="min-w-0">
                                        <Link href={edit(guest)} className="font-serif text-xl text-foreground hover:text-brand-burgundy">
                                            {guest.first_name} {guest.last_name}
                                        </Link>
                                        <p className="mt-1 text-xs text-muted-foreground">{identification(guest)}</p>
                                    </div>
                                    <span className={guest.is_active ? 'inline-flex shrink-0 items-center gap-2 text-sm text-brand-success' : 'inline-flex shrink-0 items-center gap-2 text-sm text-muted-foreground'}>
                                        <span className={guest.is_active ? 'size-1.5 rounded-full bg-brand-success' : 'size-1.5 rounded-full bg-muted-foreground/60'} aria-hidden="true" />
                                        {guest.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                </div>
                                <dl className="grid gap-3 py-4 text-sm">
                                    <div>
                                        <dt className="text-xs text-muted-foreground">Email</dt>
                                        <dd className="mt-1 break-words font-medium text-foreground">{guest.email ?? '—'}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">Phone</dt>
                                        <dd className="mt-1 font-medium text-foreground">{guest.phone ?? '—'}</dd>
                                    </div>
                                </dl>
                                {(canManage || canToggleStatus) && (
                                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                                        {canToggleStatus && (
                                            <Form {...GuestController.updateStatus.form(guest.id)}>
                                                <input type="hidden" name="is_active" value={guest.is_active ? '0' : '1'} />
                                                <Button type="submit" variant="outline" size="sm">{guest.is_active ? 'Deactivate' : 'Reactivate'}</Button>
                                            </Form>
                                        )}
                                        {canManage && <Button variant="default" size="sm" asChild><Link href={edit(guest)}>Edit guest</Link></Button>}
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                    </>
                )}

                {guests.last_page > 1 && (
                    <div className="flex items-center justify-between gap-4 text-sm">
                        <span className="text-muted-foreground">
                            Page {guests.current_page} of {guests.last_page} · {guests.total} guests
                        </span>
                        <div className="flex items-center gap-2">
                            {guests.links.map((link, index) =>
                                index === 0 || index === guests.links.length - 1
                                    ? link.url && (
                                          <Button key={link.label} variant="outline" size="icon" asChild>
                                              <Link
                                                  href={link.url}
                                                  aria-label={index === 0 ? 'Previous page' : 'Next page'}
                                              >
                                                  {index === 0 ? <ChevronLeft /> : <ChevronRight />}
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

Guests.layout = {
    breadcrumbs: [{ title: 'Guests', href: GuestController.index() }],
};
