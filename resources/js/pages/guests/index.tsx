import { Form, Head, Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, FileText, Loader2, Plus, Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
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
import { EmptyState } from '@/components/empty-state';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { titleize } from '@/lib/format';
import type { Guest } from '@/types';

type Props = {
    guests: PaginatedGuests;
    filters: GuestFilters;
    canView?: boolean;
    canCreate?: boolean;
    canEdit?: boolean;
    canManage?: boolean;
    canUpdateStayDetails?: boolean;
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
    canView = true,
    canCreate,
    canEdit,
    canManage,
    canUpdateStayDetails = false,
    canToggleStatus,
}: Props) {
    const isAuthorizedToEdit = canEdit ?? canManage ?? false;
    const isAuthorizedToCreate = canCreate ?? canManage ?? false;

    const [isSearching, setIsSearching] = useState(false);
    const [stayDetailsModalGuest, setStayDetailsModalGuest] = useState<Guest | null>(null);
    const [stayNotes, setStayNotes] = useState('');
    const [isSavingStayNotes, setIsSavingStayNotes] = useState(false);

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

    function openStayDetailsModal(guest: Guest) {
        setStayDetailsModalGuest(guest);
        setStayNotes(guest.notes ?? '');
    }

    function handleSaveStayDetails(e: React.FormEvent) {
        e.preventDefault();
        if (!stayDetailsModalGuest) return;

        setIsSavingStayNotes(true);
        router.patch(
            `/guests/${stayDetailsModalGuest.id}/stay-details`,
            { notes: stayNotes },
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsSavingStayNotes(false);
                    setStayDetailsModalGuest(null);
                },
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
                        isAuthorizedToCreate ? (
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
                    className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm sm:flex-row sm:items-center"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const search = new FormData(event.currentTarget).get('search');
                        applySearch(typeof search === 'string' ? search.trim() : '');
                    }}
                >
                    <label className="relative block min-w-0 flex-1">
                        <span className="sr-only">Search guests</span>
                        <Search className="absolute top-3.5 left-3.5 size-4 text-muted-foreground" />
                        <Input
                            name="search"
                            className="h-11 pl-10"
                            defaultValue={filters.search ?? ''}
                            placeholder="Search guests by name, email, or phone..."
                        />
                    </label>
                    <Button type="submit" variant="outline" className="h-11 px-5" disabled={isSearching}>
                        {isSearching && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                        Search
                    </Button>
                </form>

                <div className={cn('transition-opacity duration-150', isSearching && 'opacity-60 pointer-events-none')}>
                    {guests.data.length === 0 ? (
                        <EmptyState
                            title="No guests found"
                            description={
                                isAuthorizedToCreate
                                    ? 'Add a guest profile, or try a different search.'
                                    : 'Try a different search.'
                            }
                            action={
                                isAuthorizedToCreate ? (
                                    <Button asChild>
                                        <Link href={create()}>Add guest</Link>
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <>
                    <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card shadow-sm md:block">
                    <DataTable minWidthClass="min-w-[760px]">
                        <DataTableHead>
                            <DataTh>Guest</DataTh>
                            <DataTh>Email</DataTh>
                            <DataTh>Phone</DataTh>
                            <DataTh>Identification</DataTh>
                            <DataTh>Status</DataTh>
                            {(canView || isAuthorizedToEdit || canUpdateStayDetails || canToggleStatus) && <DataTh />}
                        </DataTableHead>
                        <tbody>
                            {guests.data.map((guest) => (
                                <DataRow key={guest.id}>
                                    <DataTd>
                                        <Link href={GuestController.show(guest.id)} className="font-serif text-lg font-medium text-foreground hover:text-brand-burgundy dark:hover:text-brand-gold">
                                            {guest.first_name} {guest.last_name}
                                        </Link>
                                        <div className="text-[11px] font-mono text-muted-foreground">
                                            GST-{guest.id.toString().padStart(5, '0')}
                                        </div>
                                    </DataTd>
                                    <DataTd>{guest.email ?? '—'}</DataTd>
                                    <DataTd>{guest.phone ?? '—'}</DataTd>
                                    <DataTd>{identification(guest)}</DataTd>
                                    <DataTd>
                                        <span className={guest.is_active ? 'inline-flex items-center gap-2 text-sm text-brand-success' : 'inline-flex items-center gap-2 text-sm text-muted-foreground'}>
                                            <span className={guest.is_active ? 'size-1.5 rounded-full bg-brand-success' : 'size-1.5 rounded-full bg-muted-foreground/60'} aria-hidden="true" />
                                            {guest.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </DataTd>
                                    {(canView || isAuthorizedToEdit || canUpdateStayDetails || canToggleStatus) && (
                                        <DataTd align="right">
                                            <div className="flex items-center justify-end gap-2">
                                                {canToggleStatus && (
                                                    <Form {...GuestController.updateStatus.form(guest.id)}>
                                                        <input type="hidden" name="is_active" value={guest.is_active ? '0' : '1'} />
                                                        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
                                                            {guest.is_active ? 'Deactivate' : 'Reactivate'}
                                                        </Button>
                                                    </Form>
                                                )}
                                                {canView && (
                                                    <Button variant="outline" size="sm" asChild>
                                                        <Link href={GuestController.show(guest.id)}>Profile</Link>
                                                    </Button>
                                                )}
                                                {isAuthorizedToEdit && (
                                                    <Button variant="outline" size="sm" asChild>
                                                        <Link href={edit(guest)}>Edit</Link>
                                                    </Button>
                                                )}
                                                {!isAuthorizedToEdit && canUpdateStayDetails && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => openStayDetailsModal(guest)}
                                                        className="gap-1.5"
                                                    >
                                                        <FileText className="size-3.5" />
                                                        Stay Details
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
                    <div className="grid gap-3.5 md:hidden">
                        {guests.data.map((guest) => (
                            <article key={guest.id} className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm">
                                <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                                    <div className="min-w-0">
                                        <Link href={GuestController.show(guest.id)} className="font-serif text-xl text-foreground hover:text-brand-burgundy dark:hover:text-brand-gold">
                                            {guest.first_name} {guest.last_name}
                                        </Link>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            GST-{guest.id.toString().padStart(5, '0')} • {identification(guest)}
                                        </p>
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
                                {(canView || isAuthorizedToEdit || canUpdateStayDetails || canToggleStatus) && (
                                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                                        {canToggleStatus && (
                                            <Form {...GuestController.updateStatus.form(guest.id)}>
                                                <input type="hidden" name="is_active" value={guest.is_active ? '0' : '1'} />
                                                <Button type="submit" variant="outline" size="sm">{guest.is_active ? 'Deactivate' : 'Reactivate'}</Button>
                                            </Form>
                                        )}
                                        {canView && (
                                            <Button variant="outline" size="sm" asChild>
                                                <Link href={GuestController.show(guest.id)}>Profile</Link>
                                            </Button>
                                        )}
                                        {isAuthorizedToEdit && (
                                            <Button variant="default" size="sm" asChild>
                                                <Link href={edit(guest)}>Edit guest</Link>
                                            </Button>
                                        )}
                                        {!isAuthorizedToEdit && canUpdateStayDetails && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => openStayDetailsModal(guest)}
                                                className="gap-1.5"
                                            >
                                                <FileText className="size-3.5" />
                                                Stay Details
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                    </>
                )}
                </div>

                {/* Stay Details & Operational Notes Modal */}
                <Dialog open={!!stayDetailsModalGuest} onOpenChange={(open) => !open && setStayDetailsModalGuest(null)}>
                    <DialogContent className="sm:max-w-md">
                        <form onSubmit={handleSaveStayDetails}>
                            <DialogHeader>
                                <DialogTitle className="font-serif text-lg">Update Stay Details & Preferences</DialogTitle>
                                <DialogDescription>
                                    Record operational notes and guest stay preferences for {stayDetailsModalGuest?.first_name} {stayDetailsModalGuest?.last_name}.
                                </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4 py-4">
                                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                                    <ShieldAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                                    <div>
                                        <p className="font-semibold">Operational Stay Notes Only</p>
                                        <p className="mt-0.5 text-muted-foreground leading-relaxed">
                                            Front Desk personnel may record operational stay preferences and reception remarks. Modification of protected personal data (legal name, email, phone, or identification credentials) requires Hotel Management authorization.
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="stay-notes" className="text-xs font-medium">
                                        Operational Stay Notes & Preferences
                                    </Label>
                                    <Textarea
                                        id="stay-notes"
                                        rows={4}
                                        placeholder="e.g., Prefers high floor away from elevator, allergic to feathers, early check-in requested..."
                                        value={stayNotes}
                                        onChange={(e) => setStayNotes(e.target.value)}
                                        className="text-xs"
                                    />
                                </div>
                            </div>

                            <DialogFooter className="gap-2 sm:gap-0">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setStayDetailsModalGuest(null)}
                                    disabled={isSavingStayNotes}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    className="bg-[#851638] text-white hover:bg-[#6c122e]"
                                    disabled={isSavingStayNotes}
                                >
                                    {isSavingStayNotes && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                    Save Stay Details
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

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
