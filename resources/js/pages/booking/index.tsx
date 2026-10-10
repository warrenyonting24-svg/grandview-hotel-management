import { Head, Link } from '@inertiajs/react';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import {
    DataRow,
    DataTable,
    DataTableHead,
    DataTd,
    DataTh,
} from '@/components/data-table';
import { CustomerNextStep } from '@/components/customer-next-step';
import { EmptyState } from '@/components/empty-state';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency, formatDateRange, titleize } from '@/lib/format';
import type { Reservation } from '@/types';

type Props = {
    reservations: {
        data: Reservation[];
        current_page: number;
        last_page: number;
        total: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
};

export default function MyReservations({ reservations }: Props) {
    const mostRecent = reservations.data[0];

    return (
        <>
            <Head title="My Reservations" />
            <PageShell className="space-y-6">
                <Heading
                    eyebrow="Guest portal"
                    title="My Reservations"
                    description="Upcoming, ongoing, and completed stays with Grandview Hotel & Suites."
                    actions={
                        <Button asChild>
                            <Link href={CustomerBookingController.create()}>Book a room</Link>
                        </Button>
                    }
                />

                {mostRecent && <CustomerNextStep reservation={mostRecent} />}

                {reservations.data.length === 0 ? (
                    <EmptyState
                        title="No reservations yet"
                        description="You do not have any room bookings on record. Select a suite to begin your Grandview experience."
                        action={
                            <Button asChild>
                                <Link href={CustomerBookingController.create()}>Browse & Book Rooms</Link>
                            </Button>
                        }
                    />
                ) : (
                    <div className="space-y-4">
                        <DataTable minWidthClass="min-w-[620px]">
                            <DataTableHead>
                                <DataTh>Reservation</DataTh>
                                <DataTh>Room & Suite</DataTh>
                                <DataTh className="hidden sm:table-cell">Stay Dates</DataTh>
                                <DataTh>Total Charges</DataTh>
                                <DataTh>Status</DataTh>
                                <DataTh />
                            </DataTableHead>
                            <tbody>
                                {reservations.data.map((reservation) => (
                                    <DataRow key={reservation.id}>
                                        <DataTd>
                                            <span className="font-mono text-xs font-semibold text-brand-burgundy dark:text-rose-400">
                                                {reservation.reservation_number}
                                            </span>
                                        </DataTd>
                                        <DataTd>
                                            <div className="font-medium text-foreground">
                                                {reservation.room ? `Room ${reservation.room.room_number}` : 'Room'}
                                            </div>
                                            {reservation.room?.room_type && (
                                                <div className="text-xs text-muted-foreground">
                                                    {titleize(reservation.room.room_type)}
                                                </div>
                                            )}
                                        </DataTd>
                                        <DataTd className="hidden sm:table-cell">
                                            <span className="text-xs text-muted-foreground font-medium">
                                                {formatDateRange(reservation.check_in_date, reservation.check_out_date)}
                                            </span>
                                        </DataTd>
                                        <DataTd>
                                            <span className="font-medium tabular-nums text-foreground">
                                                {formatCurrency(reservation.total_amount)}
                                            </span>
                                        </DataTd>
                                        <DataTd>
                                            <ReservationStatusBadge status={reservation.status} />
                                        </DataTd>
                                        <DataTd align="right">
                                            <Button variant="outline" size="sm" asChild className="gap-1 text-xs">
                                                <Link href={CustomerBookingController.show(reservation)}>
                                                    View Details
                                                    <ArrowUpRight className="size-3.5" />
                                                </Link>
                                            </Button>
                                        </DataTd>
                                    </DataRow>
                                ))}
                            </tbody>
                        </DataTable>

                        {/* Interactive Pagination Controls */}
                        {reservations.last_page > 1 && (
                            <div className="flex items-center justify-between gap-4 border-t border-border pt-4 text-sm">
                                <span className="text-xs text-muted-foreground">
                                    Showing page {reservations.current_page} of {reservations.last_page} ({reservations.total} total bookings)
                                </span>
                                <div className="flex items-center gap-1.5">
                                    {reservations.prev_page_url ? (
                                        <Button variant="outline" size="sm" asChild className="h-8 gap-1 text-xs">
                                            <Link href={reservations.prev_page_url}>
                                                <ChevronLeft className="size-3.5" />
                                                Previous
                                            </Link>
                                        </Button>
                                    ) : (
                                        <Button variant="outline" size="sm" disabled className="h-8 gap-1 text-xs">
                                            <ChevronLeft className="size-3.5" />
                                            Previous
                                        </Button>
                                    )}

                                    {reservations.next_page_url ? (
                                        <Button variant="outline" size="sm" asChild className="h-8 gap-1 text-xs">
                                            <Link href={reservations.next_page_url}>
                                                Next
                                                <ChevronRight className="size-3.5" />
                                            </Link>
                                        </Button>
                                    ) : (
                                        <Button variant="outline" size="sm" disabled className="h-8 gap-1 text-xs">
                                            Next
                                            <ChevronRight className="size-3.5" />
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </PageShell>
        </>
    );
}

MyReservations.layout = {
    breadcrumbs: [{ title: 'My Reservations', href: CustomerBookingController.reservations() }],
};
