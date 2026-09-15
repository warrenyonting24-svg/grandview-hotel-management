import { Form, Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import CustomerBookingController, { reservations as reservationsIndex } from '@/actions/App/Http/Controllers/CustomerBookingController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import RoomImage from '@/components/room-image';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { GuestIdType, PaymentMethod, Room } from '@/types';

type Props = {
    rooms: Room[];
    paymentMethods: PaymentMethod[];
    guestIdTypes: GuestIdType[];
    dates: { check_in_date: string; check_out_date: string };
    selectedRoomId?: number | null;
    selectionError?: string | null;
};

const formatCurrency = (amount: number) =>
    `₱${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const labelize = (value: string) =>
    value.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function CustomerBooking({ rooms, paymentMethods, guestIdTypes, dates, selectedRoomId, selectionError }: Props) {
    const [roomId, setRoomId] = useState(selectedRoomId ? String(selectedRoomId) : '');
    const [checkInDate, setCheckInDate] = useState(dates.check_in_date);
    const [checkOutDate, setCheckOutDate] = useState(dates.check_out_date);
    const selectedRoom = rooms.find((room) => String(room.id) === roomId);
    const nights = useMemo(() => {
        if (!checkInDate || !checkOutDate) return 0;
        const start = new Date(`${checkInDate}T00:00:00`);
        const end = new Date(`${checkOutDate}T00:00:00`);
        return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
    }, [checkInDate, checkOutDate]);
    const total = nights * Number(selectedRoom?.price_per_night ?? 0);

    return (
        <>
            <Head title="Book a Room" />
            <PageShell className="max-w-6xl">
                <Heading
                    eyebrow="Guest Portal"
                    title="Book Your Stay"
                    description="Choose an available suite and confirm your reservation."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={reservationsIndex()}>My reservations</Link>
                        </Button>
                    }
                />

                <Form {...CustomerBookingController.store.form()} options={{ preserveScroll: true }} className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                    {({ processing, errors }) => (
                        <>
                            <aside className="order-1 space-y-5 lg:order-none">
                                <div className="overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_18px_46px_rgba(15,28,46,0.06)]">
                                    {selectedRoom ? (
                                        <>
                                            <div className="relative">
                                                <RoomImage
                                                    src={selectedRoom.image_url}
                                                    alt={`Room ${selectedRoom.room_number}`}
                                                    interactive
                                                    className="aspect-[4/3] w-full"
                                                />
                                                <div className="absolute inset-x-0 bottom-0 bg-[#0F1C2E]/82 px-4 py-3 text-white backdrop-blur-[2px]">
                                                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">
                                                        Selected room
                                                    </p>
                                                    <p className="mt-1 font-serif text-3xl leading-none">
                                                        Room {selectedRoom.room_number}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="space-y-5 p-5 sm:p-6">
                                                <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                                                    <div>
                                                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-burgundy">
                                                            {labelize(selectedRoom.room_type)}
                                                        </p>
                                                        <h2 className="mt-2 font-serif text-2xl text-foreground">
                                                            {labelize(selectedRoom.room_type)} Suite
                                                        </h2>
                                                    </div>
                                                    <span className="rounded-full border border-[#E3D7BE] bg-[#F8F3E8] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A5B13]">
                                                        {selectedRoom.capacity} {selectedRoom.capacity === 1 ? 'guest' : 'guests'}
                                                    </span>
                                                </div>

                                                <div className="grid gap-3 text-sm sm:grid-cols-2">
                                                    <div>
                                                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                            Check-in
                                                        </p>
                                                        <p className="mt-2 font-medium text-foreground">
                                                            {formatDate(checkInDate)}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                            Check-out
                                                        </p>
                                                        <p className="mt-2 font-medium text-foreground">
                                                            {formatDate(checkOutDate)}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                            Stay
                                                        </p>
                                                        <p className="mt-2 font-medium text-foreground">
                                                            {nights} {nights === 1 ? 'night' : 'nights'}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                            Floor
                                                        </p>
                                                        <p className="mt-2 font-medium text-foreground">
                                                            Floor {selectedRoom.floor}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="rounded-2xl border border-[#E3D7BE] bg-[#F8F3E8] p-4">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span className="text-sm text-muted-foreground">Nightly rate</span>
                                                        <span className="font-serif text-2xl text-foreground">
                                                            {formatCurrency(Number(selectedRoom.price_per_night))}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="grid gap-4 p-5 sm:p-6">
                                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-burgundy">
                                                Selected room
                                            </p>
                                            <div className="rounded-2xl border border-dashed border-border bg-brand-ivory-deep p-6 text-center">
                                                <p className="font-serif text-2xl text-foreground">
                                                    Choose a room
                                                </p>
                                                <p className="mt-2 text-sm text-muted-foreground">
                                                    Your selected suite and pricing summary will appear here.
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="rounded-[1.5rem] border border-border bg-card p-5 sm:p-6">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-burgundy">
                                        Total
                                    </p>
                                    <div className="mt-3 flex items-end justify-between gap-3">
                                        <span className="font-serif text-3xl text-foreground">
                                            {formatCurrency(total)}
                                        </span>
                                        <span className="text-sm text-muted-foreground">
                                            {nights} night{nights === 1 ? '' : 's'}
                                        </span>
                                    </div>
                                </div>
                            </aside>

                            <div className="order-2 space-y-5 lg:order-none">
                                <section className="rounded-[1.75rem] border border-border bg-card p-5 shadow-[0_18px_46px_rgba(15,28,46,0.04)] sm:p-6">
                                    <div>
                                        <p className="text-[10px] font-semibold tracking-[0.2em] text-brand-gold uppercase">
                                            Stay details
                                        </p>
                                        <h2 className="mt-2 font-serif text-3xl text-foreground">
                                            Reserve your stay
                                        </h2>
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            Only active rooms without overlapping bookings are shown.
                                        </p>
                                        {selectionError && (
                                            <p className="mt-3 rounded-xl border border-[#E8CFCB] bg-[#FFF6F5] px-3 py-2 text-sm text-[#7D1838]" role="alert">
                                                {selectionError}
                                            </p>
                                        )}
                                    </div>

                                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                                        <div className="grid gap-2 sm:col-span-2">
                                            <Label htmlFor="room_id" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Select suite
                                            </Label>
                                            <select
                                                id="room_id"
                                                name="room_id"
                                                required
                                                value={roomId}
                                                onChange={(event) => setRoomId(event.target.value)}
                                                className="hms-select"
                                            >
                                                <option value="">Select an available room...</option>
                                                {rooms.map((room) => (
                                                    <option key={room.id} value={room.id}>
                                                        Room {room.room_number} · {labelize(room.room_type)} · {formatCurrency(Number(room.price_per_night))}/night
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.room_id} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="check_in_date" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Check-in
                                            </Label>
                                            <Input id="check_in_date" name="check_in_date" type="date" min={dates.check_in_date} value={checkInDate} onChange={(event) => setCheckInDate(event.target.value)} required className="bg-brand-ivory" />
                                            <InputError message={errors.check_in_date} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="check_out_date" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Check-out
                                            </Label>
                                            <Input id="check_out_date" name="check_out_date" type="date" min={checkInDate} value={checkOutDate} onChange={(event) => setCheckOutDate(event.target.value)} required className="bg-brand-ivory" />
                                            <InputError message={errors.check_out_date} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="adults" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Adults
                                            </Label>
                                            <Input id="adults" name="adults" type="number" min={1} defaultValue={1} required className="bg-brand-ivory" />
                                            <InputError message={errors.adults} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="children" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Children
                                            </Label>
                                            <Input id="children" name="children" type="number" min={0} defaultValue={0} className="bg-brand-ivory" />
                                            <InputError message={errors.children} />
                                        </div>
                                    </div>
                                </section>

                                <section className="rounded-[1.75rem] border border-border bg-card p-5 sm:p-6">
                                    <div>
                                        <p className="text-[10px] font-semibold tracking-[0.2em] text-brand-gold uppercase">
                                            Guest profile
                                        </p>
                                        <h2 className="mt-2 font-serif text-2xl text-foreground">
                                            Guest information
                                        </h2>
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            This information is used for your personal stay record and service preparation.
                                        </p>
                                    </div>

                                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                                        {([['guest_first_name', 'First name', 'text'], ['guest_last_name', 'Last name', 'text'], ['guest_email', 'Email', 'email'], ['guest_phone', 'Phone', 'text'], ['guest_address', 'Address', 'text'], ['guest_city', 'City', 'text'], ['guest_country', 'Country', 'text'], ['guest_id_number', 'ID number', 'text'], ['guest_date_of_birth', 'Date of birth', 'date']] as const).map(([name, label, type]) => (
                                            <div key={name} className="grid gap-2">
                                                <Label htmlFor={name} className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                    {label}
                                                </Label>
                                                <Input id={name} name={name} type={type} required={name === 'guest_first_name' || name === 'guest_last_name'} className="bg-brand-ivory" />
                                                <InputError message={errors[name]} />
                                            </div>
                                        ))}
                                        <div className="grid gap-2">
                                            <Label htmlFor="guest_id_type" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                ID type
                                            </Label>
                                            <select id="guest_id_type" name="guest_id_type" className="hms-select bg-brand-ivory">
                                                <option value="">Not provided</option>
                                                {guestIdTypes.map((type) => (
                                                    <option key={type} value={type}>
                                                        {labelize(type)}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.guest_id_type} />
                                        </div>
                                        <div className="grid gap-2 sm:col-span-2">
                                            <Label htmlFor="guest_notes" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Special requests or notes
                                            </Label>
                                            <textarea id="guest_notes" name="guest_notes" rows={3} placeholder="Dietary restrictions, arrival time, room preferences..." className="hms-textarea bg-brand-ivory" />
                                            <InputError message={errors.guest_notes} />
                                        </div>
                                    </div>
                                </section>

                                <section className="rounded-[1.75rem] border border-border bg-card p-5 sm:p-6">
                                    <div>
                                        <p className="text-[10px] font-semibold tracking-[0.2em] text-brand-gold uppercase">
                                            Settlement
                                        </p>
                                        <h2 className="mt-2 font-serif text-2xl text-foreground">
                                            Payment method
                                        </h2>
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            This records your reserved booking amount. No external gateway charges are made online.
                                        </p>
                                    </div>

                                    <div className="mt-6 grid gap-2 sm:max-w-sm">
                                        <Label htmlFor="payment_method" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                            Payment method
                                        </Label>
                                        <select id="payment_method" name="payment_method" required className="hms-select bg-brand-ivory">
                                            <option value="">Select a method...</option>
                                            {paymentMethods.map((method) => (
                                                <option key={method} value={method}>
                                                    {labelize(method)}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError message={errors.payment_method} />
                                    </div>
                                </section>

                                <div className="flex flex-col gap-4 rounded-[1.5rem] border border-border bg-[#F7F3EC] p-5 sm:p-6">
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-burgundy">
                                                Booking total
                                            </p>
                                            <p className="mt-2 font-serif text-4xl text-foreground">
                                                {formatCurrency(total)}
                                            </p>
                                        </div>
                                        <div className="rounded-full border border-[#D9C9A8] bg-white px-3 py-1.5 text-sm text-[#5E3C1E]">
                                            {nights} night{nights === 1 ? '' : 's'}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3">
                                        <Button type="submit" variant="gold" size="lg" disabled={processing || !roomId || nights < 1} className="flex-1 sm:flex-none">
                                            {processing ? 'Confirming Reservation...' : 'Confirm Reservation'}
                                        </Button>
                                        <Button variant="outline" size="lg" type="button" asChild className="flex-1 sm:flex-none">
                                            <Link href={reservationsIndex()}>Cancel</Link>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </Form>
            </PageShell>
        </>
    );
}

CustomerBooking.layout = {
    breadcrumbs: [{ title: 'Book a Room', href: CustomerBookingController.create() }],
};
