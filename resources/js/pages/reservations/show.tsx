import { Form, Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { checkIn, checkOut } from '@/actions/App/Http/Controllers/CheckInOutController';
import { create as paymentCreate } from '@/actions/App/Http/Controllers/PaymentController';
import ReservationController, {
    cancel,
    edit,
    index,
} from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import RoomImage from '@/components/room-image';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { Reservation } from '@/types';

type Props = {
    reservation: Reservation;
    canManage: boolean;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDateShort = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatCurrency = (val: string | number) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function ShowReservation({ reservation, canManage }: Props) {
    const [checkInOpen, setCheckInOpen] = useState(false);
    const [checkOutOpen, setCheckOutOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);

    const totalPaid = Number(reservation.total_paid ?? 0);
    const remaining = Number(reservation.remaining_balance ?? reservation.total_amount);
    const isPaid = remaining <= 0;

    return (
        <>
            <Head title={`Reservation ${reservation.reservation_number}`} />
            <PageShell className="max-w-6xl">
                <Heading
                    eyebrow="Reservation"
                    title={reservation.reservation_number}
                    description={reservation.guest ? `${reservation.guest.first_name} ${reservation.guest.last_name}` : undefined}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <ReservationStatusBadge status={reservation.status} />
                            <Button variant="outline" size="sm" asChild>
                                <Link href={index()}>Reservations</Link>
                            </Button>
                        </div>
                    }
                />

                {/* Stay summary strip */}
                <div className="grid grid-cols-2 gap-0 overflow-hidden rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)] divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Room</p>
                        <p className="mt-1.5 font-semibold">
                            {reservation.room ? `Room ${reservation.room.room_number}` : '—'}
                        </p>
                        {reservation.room?.room_type && (
                            <p className="text-muted-foreground text-xs capitalize">
                                {reservation.room.room_type}
                            </p>
                        )}
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Check-in</p>
                        <p className="mt-1.5 font-semibold">{formatDate(reservation.check_in_date)}</p>
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Check-out</p>
                        <p className="mt-1.5 font-semibold">{formatDate(reservation.check_out_date)}</p>
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Duration</p>
                        <p className="mt-1.5 font-semibold">
                            {reservation.number_of_nights}{' '}
                            {reservation.number_of_nights === 1 ? 'night' : 'nights'}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {reservation.adults} {reservation.adults === 1 ? 'adult' : 'adults'}
                            {reservation.children > 0 && `, ${reservation.children} child${reservation.children > 1 ? 'ren' : ''}`}
                        </p>
                    </div>
                </div>

                {/* Payment summary strip */}
                <div className="overflow-hidden rounded-lg border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                    <div className="flex items-center justify-between border-b border-border px-5 py-4">
                        <div>
                            <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">Settlement</p>
                            <h2 className="text-sm font-semibold text-foreground">Payment Summary</h2>
                        </div>
                        {canManage &&
                            reservation.status !== 'cancelled' &&
                            !isPaid && (
                                <Button size="sm" variant="outline" asChild>
                                    <Link href={paymentCreate.url({ query: { reservation_id: reservation.id }})}>
                                        + Record Payment
                                    </Link>
                                </Button>
                            )}
                    </div>
                    <div className="grid grid-cols-1 divide-y p-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                        <div className="px-5 py-4 sm:px-5">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Total
                            </p>
                            <p className="mt-1.5 text-lg font-semibold">
                                {formatCurrency(reservation.total_amount)}
                            </p>
                            <p className="text-muted-foreground text-xs">
                                {formatCurrency(reservation.price_per_night)}/night
                            </p>
                        </div>
                        <div className="px-5 py-4 sm:px-5">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Paid
                            </p>
                            <p className="mt-1.5 text-lg font-semibold text-brand-success">
                                {formatCurrency(totalPaid)}
                            </p>
                        </div>
                        <div className="px-5 py-4 sm:px-5">
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Remaining
                            </p>
                            {isPaid ? (
                                <p className="mt-1.5 text-lg font-semibold text-brand-success">
                                    Paid in full
                                </p>
                            ) : (
                                <p className="mt-1.5 text-lg font-bold text-brand-burgundy">
                                    {formatCurrency(remaining)}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Details grid */}
                <div className="grid gap-6 md:grid-cols-2">
                    <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                        <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">Profile</p>
                        <h2 className="mt-1 mb-4 font-serif text-lg text-foreground">Guest</h2>
                        {reservation.guest ? (
                            <dl className="grid gap-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground text-xs">Name</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {reservation.guest.first_name} {reservation.guest.last_name}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Email</dt>
                                    <dd className="mt-0.5 font-medium">{reservation.guest.email ?? '—'}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Phone</dt>
                                    <dd className="mt-0.5 font-medium">{reservation.guest.phone ?? '—'}</dd>
                                </div>
                                {(reservation.guest.address || reservation.guest.city || reservation.guest.country) && (
                                    <div>
                                        <dt className="text-muted-foreground text-xs">Address</dt>
                                        <dd className="mt-0.5 font-medium">
                                            {[
                                                reservation.guest.address,
                                                reservation.guest.city,
                                                reservation.guest.country,
                                            ]
                                                .filter(Boolean)
                                                .join(', ')}
                                        </dd>
                                    </div>
                                )}
                            </dl>
                        ) : (
                            <p className="text-muted-foreground text-sm">Guest record unavailable.</p>
                        )}
                    </div>

                    {/* Room */}
                <div className="rounded-lg border border-border bg-card p-5 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:p-6">
                    <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">Suite</p>
                    <h2 className="mt-1 mb-4 font-serif text-lg text-foreground">Room Details</h2>
                        {reservation.room ? (
                            <div className="grid gap-4 sm:grid-cols-[minmax(10rem,0.9fr)_1.1fr] sm:items-start">
                                <RoomImage
                                    src={reservation.room.image_url}
                                    alt={`Room ${reservation.room.room_number}`}
                                    className="aspect-[3/2] w-full rounded-md"
                                />
                                <dl className="grid gap-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground text-xs">Room</dt>
                                    <dd className="mt-0.5 font-serif text-lg font-semibold">Room {reservation.room.room_number}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Room Type</dt>
                                    <dd className="mt-0.5 font-medium capitalize">{reservation.room.room_type}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Capacity</dt>
                                    <dd className="mt-0.5 font-medium">{reservation.room.capacity} persons</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Floor</dt>
                                    <dd className="mt-0.5 font-medium">Floor {reservation.room.floor}</dd>
                                </div>
                                </dl>
                            </div>
                        ) : (
                            <p className="text-muted-foreground text-sm">Room record unavailable.</p>
                        )}
                    </div>
                </div>

                {/* Stay timeline */}
                {(reservation.checked_in_at || reservation.checked_out_at) && (
                    <div>
                        <h2 className="mb-4 font-serif text-lg">Activity</h2>
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            {reservation.checked_in_at && (
                                <div>
                                    <dt className="text-muted-foreground text-xs">Checked In</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {new Date(reservation.checked_in_at).toLocaleString('en-US', {
                                            month: 'short',
                                            day: 'numeric',
                                            year: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })}
                                    </dd>
                                </div>
                            )}
                            {reservation.checked_out_at && (
                                <div>
                                    <dt className="text-muted-foreground text-xs">Checked Out</dt>
                                    <dd className="mt-0.5 font-medium">
                                        {new Date(reservation.checked_out_at).toLocaleString('en-US', {
                                            month: 'short',
                                            day: 'numeric',
                                            year: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </div>
                )}

                {/* Notes */}
                {(reservation.special_requests || reservation.notes) && (
                    <div className="space-y-4 border-y border-border py-5">
                        <h2 className="font-serif text-lg">Notes</h2>
                        {reservation.special_requests && (
                            <div>
                                <div className="text-muted-foreground text-xs">Special Requests</div>
                                <div className="mt-1 text-sm">{reservation.special_requests}</div>
                            </div>
                        )}
                        {reservation.notes && (
                            <div>
                                <div className="text-muted-foreground text-xs">Internal Notes</div>
                                <div className="mt-1 text-sm">{reservation.notes}</div>
                            </div>
                        )}
                    </div>
                )}

                {/* Operational actions */}
                {canManage && (
                    <div className="flex flex-col items-stretch gap-3 border-y border-border bg-card py-4 sm:flex-row sm:flex-wrap sm:items-center">
                        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand-gold uppercase sm:mr-2">Available actions</p>

                        {reservation.status === 'confirmed' && (
                            <Button
                                className="bg-brand-success text-brand-ivory hover:bg-brand-success/85"
                                onClick={() => setCheckInOpen(true)}
                            >
                                Check In
                            </Button>
                        )}

                        {reservation.status === 'checked_in' && (
                            <Button
                                className="bg-brand-burgundy text-brand-ivory hover:bg-brand-burgundy-hover"
                                onClick={() => setCheckOutOpen(true)}
                            >
                                Check Out
                            </Button>
                        )}

                        {reservation.status !== 'cancelled' &&
                            reservation.status !== 'checked_in' &&
                            reservation.status !== 'checked_out' && (
                                <Button variant="outline" asChild>
                                    <Link href={edit(reservation)}>Edit Reservation</Link>
                                </Button>
                            )}

                        {['pending', 'confirmed'].includes(reservation.status) && (
                                <Button
                                    variant="outline"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => setCancelOpen(true)}
                                >
                                    Cancel Reservation
                                </Button>
                            )}
                    </div>
                )}
            </PageShell>

            {/* Check-in dialog */}
            <Dialog open={checkInOpen} onOpenChange={setCheckInOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Confirm Check-in</DialogTitle>
                        <DialogDescription>
                            Check in{' '}
                            <strong>
                                {reservation.guest?.first_name} {reservation.guest?.last_name}
                            </strong>{' '}
                            to <strong>Room {reservation.room?.room_number}</strong>?
                        </DialogDescription>
                    </DialogHeader>
                    <div className="text-muted-foreground grid grid-cols-2 gap-3 rounded-[5px] border border-border bg-secondary p-3 text-sm">
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Check-in</p>
                            <p className="font-medium">{formatDate(reservation.check_in_date)}</p>
                        </div>
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Check-out</p>
                            <p className="font-medium">{formatDate(reservation.check_out_date)}</p>
                        </div>
                        {!isPaid && (
                            <div className="col-span-2">
                                <p className="text-xs font-medium uppercase tracking-wide">Outstanding Balance</p>
                                <p className="font-semibold text-brand-burgundy">
                                    {formatCurrency(remaining)}
                                </p>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCheckInOpen(false)}>
                            Cancel
                        </Button>
                        <Form
                            {...checkIn.form(reservation.id)}
                            onSuccess={() => setCheckInOpen(false)}
                        >
                            <Button type="submit" className="bg-brand-success text-brand-ivory hover:bg-brand-success/85">
                                Confirm Check-in
                            </Button>
                        </Form>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Check-out dialog */}
            <Dialog open={checkOutOpen} onOpenChange={setCheckOutOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Confirm Check-out</DialogTitle>
                        <DialogDescription>
                            Check out{' '}
                            <strong>
                                {reservation.guest?.first_name} {reservation.guest?.last_name}
                            </strong>{' '}
                            from <strong>Room {reservation.room?.room_number}</strong>?
                        </DialogDescription>
                    </DialogHeader>
                    <div className="text-muted-foreground grid grid-cols-2 gap-3 rounded-[5px] border border-border bg-secondary p-3 text-sm">
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Check-out date</p>
                            <p className="font-medium">{formatDate(reservation.check_out_date)}</p>
                        </div>
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide">Duration</p>
                            <p className="font-medium">
                                {reservation.number_of_nights}{' '}
                                {reservation.number_of_nights === 1 ? 'night' : 'nights'}
                            </p>
                        </div>
                        <div className="col-span-2">
                            <p className="text-xs font-medium uppercase tracking-wide">Balance</p>
                            {isPaid ? (
                                <p className="font-semibold text-brand-success">
                                    Paid in full
                                </p>
                            ) : (
                                <p className="font-semibold text-brand-burgundy">
                                    {formatCurrency(remaining)} outstanding
                                </p>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCheckOutOpen(false)}>
                            Cancel
                        </Button>
                        <Form
                            {...checkOut.form(reservation.id)}
                            onSuccess={() => setCheckOutOpen(false)}
                        >
                            <Button
                                type="submit"
                                className="bg-brand-burgundy text-brand-ivory hover:bg-brand-burgundy-hover"
                            >
                                Confirm Check-out
                            </Button>
                        </Form>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Cancel dialog */}
            <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Cancel Reservation</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to cancel{' '}
                            <strong>{reservation.reservation_number}</strong>? This action cannot be
                            undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCancelOpen(false)}>
                            Keep Reservation
                        </Button>
                        <Form
                            {...cancel.form(reservation.id)}
                            onSuccess={() => setCancelOpen(false)}
                        >
                            <Button
                                type="submit"
                                variant="outline"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                                Cancel Reservation
                            </Button>
                        </Form>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

ShowReservation.layout = {
    breadcrumbs: [{ title: 'Reservations', href: ReservationController.index() }],
};
