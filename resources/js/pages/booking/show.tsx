import { Head, Link } from '@inertiajs/react';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import RoomImage from '@/components/room-image';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDateRange } from '@/lib/format';
import type { Reservation } from '@/types';

type Props = { reservation: Reservation };

export default function CustomerReservation({ reservation }: Props) {
    const totalPaid = Number(reservation.total_paid ?? 0);
    const remaining = Number(reservation.remaining_balance ?? reservation.total_amount);
    const isPaid = remaining <= 0;

    return (
        <>
            <Head title={`Reservation ${reservation.reservation_number}`} />
            <PageShell className="max-w-6xl">
                <Heading
                    eyebrow="Guest Portal"
                    title={reservation.reservation_number}
                    description="Your stay record, room details, and payment summary."
                    actions={
                        <div className="flex items-center gap-2">
                            <ReservationStatusBadge status={reservation.status} />
                            <Button variant="outline" asChild>
                                <Link href={CustomerBookingController.reservations()}>My Reservations</Link>
                            </Button>
                        </div>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
                    <section className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_18px_42px_rgba(15,28,46,0.05)]">
                        <div className="relative">
                            {reservation.room && (
                                <RoomImage
                                    src={reservation.room.image_url}
                                    alt={`Room ${reservation.room.room_number}`}
                                    className="h-72 w-full object-cover md:h-80"
                                    interactive
                                />
                            )}
                            <div className="absolute inset-x-0 bottom-0 bg-[#0F1C2E]/80 px-5 py-4 text-white backdrop-blur-sm">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">
                                    Stay details
                                </p>
                                <p className="mt-2 font-serif text-3xl leading-none">
                                    {reservation.room ? `Room ${reservation.room.room_number}` : 'Reservation'}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-6 p-5 sm:p-6">
                            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-burgundy">
                                        Accommodations
                                    </p>
                                    <h2 className="mt-2 font-serif text-3xl text-foreground">
                                        {reservation.room ? reservation.room.room_type : 'Reserved suite'}
                                    </h2>
                                </div>
                                <ReservationStatusBadge status={reservation.status} />
                            </div>

                            <dl className="grid gap-4 text-sm sm:grid-cols-3">
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Check-in
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {formatDateRange(reservation.check_in_date, reservation.check_in_date)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Check-out
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {formatDateRange(reservation.check_out_date, reservation.check_out_date)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Stay
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground tabular-nums">
                                        {reservation.number_of_nights} {reservation.number_of_nights === 1 ? 'night' : 'nights'}
                                    </dd>
                                </div>
                            </dl>

                            <div className="rounded-2xl border border-[#E3D7BE] bg-[#F8F5EF] p-4">
                                <div className="flex items-center justify-between gap-3 text-sm">
                                    <span className="text-muted-foreground">Stay dates</span>
                                    <span className="font-medium text-foreground">
                                        {formatDateRange(reservation.check_in_date, reservation.check_out_date)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>

                    <div className="space-y-6">
                        <section className="rounded-[1.5rem] border border-border bg-card p-5 shadow-[0_18px_42px_rgba(15,28,46,0.04)] sm:p-6">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">
                                Guest profile
                            </p>
                            <h2 className="mt-2 font-serif text-2xl text-foreground">Guest details</h2>

                            <dl className="mt-5 space-y-4 text-sm">
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Name
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {reservation.guest ? `${reservation.guest.first_name} ${reservation.guest.last_name}` : 'Guest information unavailable'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Email
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {reservation.guest?.email ?? '—'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Phone
                                    </dt>
                                    <dd className="mt-2 font-medium text-foreground">
                                        {reservation.guest?.phone ?? '—'}
                                    </dd>
                                </div>
                            </dl>
                        </section>

                        <section className="rounded-[1.5rem] border border-border bg-card p-5 shadow-[0_18px_42px_rgba(15,28,46,0.04)] sm:p-6">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">
                                Settlement
                            </p>
                            <h2 className="mt-2 font-serif text-2xl text-foreground">Payment summary</h2>

                            <div className="mt-5 space-y-4">
                                <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                                    <span className="text-sm text-muted-foreground">Total</span>
                                    <span className="font-medium text-foreground tabular-nums">
                                        {formatCurrency(reservation.total_amount)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                                    <span className="text-sm text-muted-foreground">Paid</span>
                                    <span className="font-medium text-brand-success tabular-nums">
                                        {formatCurrency(totalPaid)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-sm text-muted-foreground">Remaining</span>
                                    <span className={`font-medium tabular-nums ${isPaid ? 'text-brand-success' : 'text-brand-burgundy'}`}>
                                        {isPaid ? 'Paid in full' : formatCurrency(remaining)}
                                    </span>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            </PageShell>
        </>
    );
}

CustomerReservation.layout = {
    breadcrumbs: [{ title: 'My Reservations', href: CustomerBookingController.reservations() }],
};
