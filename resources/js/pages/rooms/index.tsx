import { Head, Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import RoomController, {
    create,
    edit,
    index,
} from '@/actions/App/Http/Controllers/RoomController';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import ReservationController from '@/actions/App/Http/Controllers/ReservationController';
import {
    DataRow,
    DataTable,
    DataTableHead,
    DataTd,
    DataTh,
} from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import Heading from '@/components/heading';
import { NativeSelect } from '@/components/native-select';
import { PageShell } from '@/components/page-shell';
import RoomImage from '@/components/room-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency, titleize } from '@/lib/format';
import type { Room, RoomStatus, RoomType } from '@/types';

type Props = {
    rooms: PaginatedRooms;
    filters: RoomFilters;
    roomTypes: RoomType[];
    statuses: RoomStatus[];
    canManage: boolean;
    isCustomer: boolean;
    dates: { check_in_date: string; check_out_date: string };
};

type RoomFilters = {
    search?: string;
    room_type?: RoomType;
    status?: RoomStatus;
    active?: boolean | string;
    check_in_date?: string;
    check_out_date?: string;
};

type PaginatedRooms = {
    data: Room[];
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

const statusClasses: Record<RoomStatus, string> = {
    available: 'border-brand-success/25 bg-brand-success/10 text-brand-success',
    occupied: 'border-brand-burgundy/25 bg-brand-burgundy/10 text-brand-burgundy',
    reserved: 'border-border bg-secondary text-muted-foreground',
    cleaning: 'border-border bg-secondary text-muted-foreground',
    maintenance: 'border-brand-warning/25 bg-brand-warning/10 text-brand-warning',
};

function applyFilters(filters: RoomFilters) {
    const query = Object.fromEntries(
        Object.entries(filters).filter(
            ([, value]) => value !== '' && value !== undefined,
        ),
    );

    router.get(index.url({ query }), {}, { preserveState: true, replace: true });
}

function bookingHref(roomId: number, dates: Props['dates']) {
    return CustomerBookingController.create.url({
        query: { ...dates, room_id: roomId },
    });
}

function formatDate(dateStr?: string | null) {
    if (!dateStr) return '—';

    return new Date(`${dateStr.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

export default function Rooms({
    rooms,
    filters,
    roomTypes,
    statuses,
    canManage,
    isCustomer,
    dates,
}: Props) {
    return (
        <>
            <Head title="Rooms" />
            <PageShell>
                <Heading
                    eyebrow={isCustomer ? 'Accommodations' : 'Operations'}
                    title={isCustomer ? 'Rooms & Suites' : 'Rooms'}
                    description={
                        isCustomer
                            ? 'Choose a room for your stay. Rates shown are nightly.'
                            : 'Hotel inventory, rates, and room status.'
                    }
                    actions={
                        canManage ? (
                            <Button asChild>
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    Add room
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                {!isCustomer && (
                    <form
                        className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.03)] md:flex-row md:items-center"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const search = new FormData(event.currentTarget).get('search');
                            applyFilters({
                                ...filters,
                                search: typeof search === 'string' ? search : filters.search,
                            });
                        }}
                    >
                        <label className="relative block min-w-0 flex-1">
                            <span className="sr-only">Search rooms</span>
                            <Search className="absolute top-3 left-3.5 size-4 text-muted-foreground" />
                            <Input
                                name="search"
                                className="pl-10"
                                defaultValue={filters.search ?? ''}
                                placeholder="Search by room number"
                            />
                        </label>
                        <NativeSelect
                            aria-label="Filter by status"
                            className="md:w-40"
                            value={filters.status ?? ''}
                            onChange={(event) =>
                                applyFilters({
                                    ...filters,
                                    status: event.target.value as RoomStatus,
                                })
                            }
                        >
                            <option value="">All statuses</option>
                            {statuses.map((status) => (
                                <option key={status} value={status}>
                                    {titleize(status)}
                                </option>
                            ))}
                        </NativeSelect>
                        <NativeSelect
                            aria-label="Filter by room type"
                            className="md:w-44"
                            value={filters.room_type ?? ''}
                            onChange={(event) =>
                                applyFilters({
                                    ...filters,
                                    room_type: event.target.value as RoomType,
                                })
                            }
                        >
                            <option value="">All types</option>
                            {roomTypes.map((type) => (
                                <option key={type} value={type}>
                                    {titleize(type)}
                                </option>
                            ))}
                        </NativeSelect>
                        <NativeSelect
                            aria-label="Filter by active state"
                            className="md:w-36"
                            value={filters.active === undefined ? '' : String(filters.active)}
                            onChange={(event) =>
                                applyFilters({
                                    ...filters,
                                    active: event.target.value === '' ? undefined : event.target.value,
                                })
                            }
                        >
                            <option value="">All states</option>
                            <option value="1">Active</option>
                            <option value="0">Inactive</option>
                        </NativeSelect>
                        <Button type="submit" variant="outline" size="default" className="rounded-xl px-5">
                            Search
                        </Button>
                    </form>
                )}

                {rooms.data.length === 0 ? (
                    <EmptyState
                        title="No rooms found"
                        description={
                            canManage
                                ? 'Add a room to the inventory, or adjust the current filters.'
                                : 'No rooms match the current selection.'
                        }
                        action={
                            canManage ? (
                                <Button asChild>
                                    <Link href={create()}>Add room</Link>
                                </Button>
                            ) : undefined
                        }
                    />
                ) : isCustomer ? (
                    <div className="space-y-5">
                        <div className="rounded-[1.5rem] border border-border bg-card p-4 shadow-[0_10px_28px_rgba(15,28,46,0.04)] sm:p-5">
                            <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-burgundy">
                                        Stay details
                                    </p>
                                    <p className="mt-1 text-foreground">
                                        {dates.check_in_date && dates.check_out_date
                                            ? `${formatDate(dates.check_in_date)} – ${formatDate(dates.check_out_date)}`
                                            : 'Select your dates'}
                                    </p>
                                </div>
                                <p className="text-muted-foreground">
                                    {rooms.total} room{rooms.total === 1 ? '' : 's'} available
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                            {rooms.data.map((room) => (
                                <article key={room.id} className="group overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_10px_30px_rgba(15,28,46,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_38px_rgba(15,28,46,0.08)]">
                                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-brand-ivory-deep">
                                        <RoomImage
                                            src={room.image_url}
                                            alt={`Room ${room.room_number}`}
                                            interactive
                                            className="h-full w-full rounded-none"
                                        />
                                        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-[#0F1C2E]/82 px-4 py-3 text-white backdrop-blur-[2px]">
                                            <div>
                                                <p className="text-[10px] font-semibold tracking-[0.18em] text-brand-gold uppercase">
                                                    Room
                                                </p>
                                                <p className="mt-0.5 font-serif text-[2rem] leading-none">
                                                    {room.room_number}
                                                </p>
                                            </div>
                                            <span className={room.is_available_for_dates ? 'inline-flex rounded-full border border-brand-gold/50 bg-brand-gold/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-gold' : 'inline-flex rounded-full border border-white/30 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white'}>
                                                {room.is_available_for_dates ? 'Available' : 'Unavailable'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-5 p-5 sm:p-6">
                                        <div>
                                            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-burgundy">
                                                Floor {room.floor}
                                            </p>
                                            <h2 className="mt-2 font-serif text-[2rem] leading-none text-foreground">
                                                {titleize(room.room_type)}
                                            </h2>
                                        </div>

                                        {room.description && (
                                            <p className="text-sm leading-relaxed text-muted-foreground line-clamp-2">
                                                {room.description}
                                            </p>
                                        )}

                                        <div className="grid grid-cols-2 gap-3 border-y border-border py-4 text-sm">
                                            <div>
                                                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                    Capacity
                                                </p>
                                                <p className="mt-2 font-medium text-foreground">
                                                    {room.capacity} {room.capacity === 1 ? 'guest' : 'guests'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                    Rate
                                                </p>
                                                <p className="mt-2 font-medium text-foreground">
                                                    {formatCurrency(room.price_per_night)}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                    Availability
                                                </p>
                                                <span className={room.is_available_for_dates ? 'text-[#1E5E2D]' : 'text-[#7D1838]'}>
                                                    {room.is_available_for_dates ? 'Open for your dates' : 'Not available'}
                                                </span>
                                            </div>

                                            {room.is_available_for_dates ? (
                                                <Button size="sm" className="w-full" asChild>
                                                    <Link href={bookingHref(room.id, dates)}>Book this room</Link>
                                                </Button>
                                            ) : (
                                                <div className="rounded-xl border border-border bg-brand-ivory-deep px-3 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                                                    Unavailable for these dates
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                ) : (
                    <DataTable minWidthClass="min-w-[1080px]">
                        <DataTableHead>
                            <DataTh>Room</DataTh>
                            <DataTh>Photo</DataTh>
                            <DataTh>Type</DataTh>
                            <DataTh>Floor</DataTh>
                            <DataTh>Capacity</DataTh>
                            <DataTh>Rate / night</DataTh>
                            <DataTh>Status</DataTh>
                            <DataTh>Guest</DataTh>
                            <DataTh>Stay</DataTh>
                            <DataTh>Reservation</DataTh>
                            <DataTh>State</DataTh>
                            {canManage && <DataTh />}
                        </DataTableHead>
                        <tbody>
                            {rooms.data.map((room) => {
                                const reservation = room.current_reservation ?? room.upcoming_reservation;
                                const isCurrent = room.current_reservation !== null && room.current_reservation !== undefined;

                                return (
                                <DataRow key={room.id}>
                                    <DataTd>
                                        <span className="font-serif text-xl text-foreground">{room.room_number}</span>
                                    </DataTd>
                                    <DataTd>
                                        <RoomImage
                                            src={room.image_url}
                                            alt={`Room ${room.room_number}`}
                                            className="size-14 rounded-md"
                                        />
                                    </DataTd>
                                    <DataTd>{titleize(room.room_type)}</DataTd>
                                    <DataTd>{room.floor}</DataTd>
                                    <DataTd>
                                        {room.capacity} {room.capacity === 1 ? 'guest' : 'guests'}
                                    </DataTd>
                                    <DataTd>
                                        <span className="font-medium tabular-nums">
                                            {formatCurrency(room.price_per_night)}
                                        </span>
                                    </DataTd>
                                    <DataTd>
                                        <Badge variant="outline" className={statusClasses[room.status]}>
                                            {titleize(room.status)}
                                        </Badge>
                                    </DataTd>
                                    <DataTd>
                                        {reservation?.guest ? (
                                            <div>
                                                <p className="font-medium">
                                                    {reservation.guest.first_name} {reservation.guest.last_name}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {isCurrent ? 'Current guest' : 'Upcoming guest'}
                                                </p>
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground">No current booking</span>
                                        )}
                                    </DataTd>
                                    <DataTd>
                                        {reservation ? (
                                            <div className="whitespace-nowrap">
                                                <p>{formatDate(reservation.check_in_date)} <span className="text-muted-foreground">→</span> {formatDate(reservation.check_out_date)}</p>
                                                <p className="text-xs text-muted-foreground">{titleize(reservation.status)}</p>
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground">—</span>
                                        )}
                                    </DataTd>
                                    <DataTd>
                                        {reservation ? (
                                            <Link
                                                href={ReservationController.show(reservation)}
                                                className="font-mono text-xs font-medium hover:underline"
                                            >
                                                {reservation.reservation_number}
                                            </Link>
                                        ) : (
                                            <span className="text-muted-foreground">—</span>
                                        )}
                                    </DataTd>
                                    <DataTd>
                                        <span className={room.is_active ? 'text-foreground' : 'text-muted-foreground'}>
                                            {room.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </DataTd>
                                    {canManage && (
                                        <DataTd align="right">
                                            <Button variant="ghost" size="sm" asChild>
                                                <Link href={edit(room)}>Edit</Link>
                                            </Button>
                                        </DataTd>
                                    )}
                                </DataRow>
                                );
                            })}
                        </tbody>
                    </DataTable>
                )}

                {rooms.last_page > 1 && (
                    <div className="flex items-center justify-between gap-4 text-sm">
                        <span className="text-muted-foreground">
                            Page {rooms.current_page} of {rooms.last_page} · {rooms.total} rooms
                        </span>
                        <div className="flex items-center gap-2">
                            {rooms.links.map((link, index) =>
                                index === 0 || index === rooms.links.length - 1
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

Rooms.layout = {
    breadcrumbs: [{ title: 'Rooms', href: RoomController.index() }],
};
