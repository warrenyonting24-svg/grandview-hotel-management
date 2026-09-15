import { Form, Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import ReservationController, {
    index,
    show,
} from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import InputError from '@/components/input-error';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Guest, Reservation, Room } from '@/types';

type Props = {
    reservation: Reservation;
    guests: Guest[];
    rooms: Room[];
};

const formatCurrency = (amount: number) =>
    `₱${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function EditReservation({ reservation, guests, rooms }: Props) {
    const [selectedRoomId, setSelectedRoomId] = useState<string>(String(reservation.room_id));
    const [checkInDate, setCheckInDate] = useState<string>(reservation.check_in_date.slice(0, 10));
    const [checkOutDate, setCheckOutDate] = useState<string>(reservation.check_out_date.slice(0, 10));

    const selectedRoom = useMemo(
        () => rooms.find((r) => String(r.id) === selectedRoomId),
        [rooms, selectedRoomId],
    );

    const nights = useMemo(() => {
        if (!checkInDate || !checkOutDate) return 0;
        const start = new Date(checkInDate + 'T00:00:00');
        const end = new Date(checkOutDate + 'T00:00:00');
        const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        return diff > 0 ? diff : 0;
    }, [checkInDate, checkOutDate]);

    const pricePerNight = selectedRoom ? parseFloat(String(selectedRoom.price_per_night)) : 0;
    const totalAmount = nights > 0 ? nights * pricePerNight : 0;

    return (
        <>
            <Head title={`Edit ${reservation.reservation_number}`} />
            <PageShell narrow>
                <Heading
                    eyebrow="Reservations"
                    title={`Edit ${reservation.reservation_number}`}
                    description="Update booking details, guest, dates, or status."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <ReservationStatusBadge status={reservation.status} />
                            <Button variant="outline" size="sm" asChild>
                                <Link href={show(reservation)}>View</Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={index()}>Reservations</Link>
                            </Button>
                        </div>
                    }
                />

                {/* Form card */}
                <div className="rounded-2xl border border-border bg-card shadow-[0_4px_24px_rgba(15,28,46,0.03)]">
                    <Form
                        {...ReservationController.update.form(reservation.id)}
                        options={{ preserveScroll: true }}
                        className="grid gap-0 divide-y"
                    >
                        {({ processing, errors }) => (
                            <>
                                {/* Guest & Room */}
                                <section className="grid gap-4 p-5 md:p-6">
                                    <h2 className="text-sm font-semibold">Reservation details</h2>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="guest_id">Guest</Label>
                                            <select
                                                id="guest_id"
                                                name="guest_id"
                                                defaultValue={reservation.guest_id}
                                                required
                                                className="hms-select"
                                            >
                                                {guests.map((g) => (
                                                    <option key={g.id} value={g.id}>
                                                        {g.last_name}, {g.first_name}{' '}
                                                        {g.phone ? `(${g.phone})` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.guest_id} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="room_id">Room</Label>
                                            <select
                                                id="room_id"
                                                name="room_id"
                                                value={selectedRoomId}
                                                onChange={(e) => setSelectedRoomId(e.target.value)}
                                                required
                                                className="hms-select"
                                            >
                                                {rooms.map((r) => (
                                                    <option key={r.id} value={r.id}>
                                                        Room {r.room_number} — {r.room_type.toUpperCase()} —{' '}
                                                        {formatCurrency(parseFloat(String(r.price_per_night)))}/night
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.room_id} />
                                        </div>
                                    </div>
                                </section>

                                {/* Stay dates */}
                                <section className="grid gap-4 p-5 md:p-6">
                                    <h2 className="text-sm font-semibold">Stay duration</h2>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="check_in_date">Check-in date</Label>
                                            <Input
                                                id="check_in_date"
                                                name="check_in_date"
                                                type="date"
                                                value={checkInDate}
                                                onChange={(e) => setCheckInDate(e.target.value)}
                                                required
                                            />
                                            <InputError message={errors.check_in_date} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="check_out_date">Check-out date</Label>
                                            <Input
                                                id="check_out_date"
                                                name="check_out_date"
                                                type="date"
                                                value={checkOutDate}
                                                min={checkInDate}
                                                onChange={(e) => setCheckOutDate(e.target.value)}
                                                required
                                            />
                                            <InputError message={errors.check_out_date} />
                                        </div>
                                    </div>
                                </section>

                                {/* Guests */}
                                <section className="grid gap-4 p-5 md:p-6">
                                    <h2 className="text-sm font-semibold">Guests</h2>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="adults">Adults</Label>
                                            <Input
                                                id="adults"
                                                name="adults"
                                                type="number"
                                                min={1}
                                                defaultValue={reservation.adults}
                                                required
                                            />
                                            <InputError message={errors.adults} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="children">Children</Label>
                                            <Input
                                                id="children"
                                                name="children"
                                                type="number"
                                                min={0}
                                                defaultValue={reservation.children}
                                            />
                                            <InputError message={errors.children} />
                                        </div>
                                    </div>
                                </section>

                                {/* Stay summary */}
                                <section className="p-5 md:p-6">
                                    <div className="bg-muted/40 border-border grid grid-cols-2 gap-4 rounded-lg border p-4 text-sm sm:grid-cols-4">
                                        <div>
                                            <div className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                                Room
                                            </div>
                                            <div className="mt-0.5 font-medium">
                                                {selectedRoom ? `Room ${selectedRoom.room_number}` : 'None'}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                                Price / night
                                            </div>
                                            <div className="mt-0.5 font-medium">
                                                {selectedRoom ? formatCurrency(pricePerNight) : '—'}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                                Nights
                                            </div>
                                            <div className="mt-0.5 font-medium">
                                                {nights} {nights === 1 ? 'night' : 'nights'}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                                Recalculated total
                                            </div>
                                            <div className="text-primary mt-0.5 text-base font-semibold">
                                                {formatCurrency(totalAmount)}
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                {/* Notes */}
                                <section className="grid gap-4 p-5 md:p-6">
                                    <h2 className="text-sm font-semibold">Additional information</h2>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="special_requests">Special requests</Label>
                                            <textarea
                                                id="special_requests"
                                                name="special_requests"
                                                defaultValue={reservation.special_requests ?? ''}
                                                rows={3}
                                                placeholder="e.g., Late check-in, extra pillows, quiet room"
                                                className="hms-textarea resize-y"
                                            />
                                            <InputError message={errors.special_requests} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="notes">Internal notes</Label>
                                            <textarea
                                                id="notes"
                                                name="notes"
                                                defaultValue={reservation.notes ?? ''}
                                                rows={3}
                                                placeholder="Staff or front-desk notes"
                                                className="hms-textarea resize-y"
                                            />
                                            <InputError message={errors.notes} />
                                        </div>
                                    </div>
                                </section>

                                {/* Actions */}
                                <div className="flex flex-wrap items-center gap-3 p-5 md:p-6">
                                    <Button type="submit" disabled={processing}>
                                        {processing ? 'Saving…' : 'Save Changes'}
                                    </Button>
                                    <Button variant="outline" type="button" asChild>
                                        <Link href={show(reservation)}>Cancel</Link>
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </div>
            </PageShell>
        </>
    );
}

EditReservation.layout = {
    breadcrumbs: [{ title: 'Reservations', href: ReservationController.index() }],
};
