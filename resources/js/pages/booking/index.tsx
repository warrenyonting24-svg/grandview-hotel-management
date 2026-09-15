import { Head, Link } from '@inertiajs/react';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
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
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDateRange } from '@/lib/format';
import type { Reservation } from '@/types';

type Props = {
    reservations: {
        data: Reservation[];
        current_page: number;
        last_page: number;
    };
};

export default function MyReservations({ reservations }: Props) {
    return (
        <>
            <Head title="My Reservations" />
            <PageShell>
                <Heading
                    eyebrow="Guest portal"
                    title="My Reservations"
                    description="Upcoming and past stays."
                    actions={
                        <Button asChild>
                            <Link href={CustomerBookingController.create()}>Book a room</Link>
                        </Button>
                    }
                />

                {reservations.data.length === 0 ? (
                    <EmptyState
                        title="No reservations yet"
                        description="Choose a room to make your first booking."
                        action={
                            <Button asChild>
                                <Link href={CustomerBookingController.create()}>Browse rooms</Link>
                            </Button>
                        }
                    />
                ) : (
                    <DataTable minWidthClass="min-w-[620px]">
                        <DataTableHead>
                            <DataTh>Reservation</DataTh>
                            <DataTh>Room</DataTh>
                            <DataTh className="hidden sm:table-cell">Stay</DataTh>
                            <DataTh>Total</DataTh>
                            <DataTh>Status</DataTh>
                            <DataTh />
                        </DataTableHead>
                        <tbody>
                            {reservations.data.map((reservation) => (
                                <DataRow key={reservation.id}>
                                    <DataTd>
                                        <span className="font-mono text-xs font-medium">
                                            {reservation.reservation_number}
                                        </span>
                                    </DataTd>
                                    <DataTd>Room {reservation.room?.room_number ?? '—'}</DataTd>
                                    <DataTd className="hidden sm:table-cell">{formatDateRange(reservation.check_in_date, reservation.check_out_date)}</DataTd>
                                    <DataTd>
                                        <span className="font-medium tabular-nums">
                                            {formatCurrency(reservation.total_amount)}
                                        </span>
                                    </DataTd>
                                    <DataTd>
                                        <ReservationStatusBadge status={reservation.status} />
                                    </DataTd>
                                    <DataTd align="right">
                                        <Button variant="ghost" size="sm" asChild>
                                            <Link href={CustomerBookingController.show(reservation)}>View</Link>
                                        </Button>
                                    </DataTd>
                                </DataRow>
                            ))}
                        </tbody>
                    </DataTable>
                )}

                {reservations.last_page > 1 && (
                    <p className="text-sm text-muted-foreground">
                        Page {reservations.current_page} of {reservations.last_page}
                    </p>
                )}
            </PageShell>
        </>
    );
}

MyReservations.layout = {
    breadcrumbs: [{ title: 'My Reservations', href: CustomerBookingController.reservations() }],
};
