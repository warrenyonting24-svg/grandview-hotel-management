import { Form, Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import ReservationController, { index } from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import RoomImage from '@/components/room-image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Guest, GuestIdType, PaymentMethod, Room } from '@/types';

type Props = {
    guests: Guest[];
    rooms: Room[];
    paymentMethods: PaymentMethod[];
    guestIdTypes: GuestIdType[];
};

const formatCurrency = (amount: number) =>
    `₱${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const labelize = (value: string) =>
    value.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function CreateReservation({ guests, rooms, paymentMethods, guestIdTypes }: Props) {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    const [selectedRoomId, setSelectedRoomId] = useState('');
    const [guestMode, setGuestMode] = useState<'existing' | 'new'>('existing');
    const [guestSearch, setGuestSearch] = useState('');
    const [checkInDate, setCheckInDate] = useState(todayStr);
    const [checkOutDate, setCheckOutDate] = useState(tomorrowStr);
    const [amountPaid, setAmountPaid] = useState('0');

    const selectedRoom = rooms.find((room) => String(room.id) === selectedRoomId);

    const filteredGuests = useMemo(() => {
        const query = guestSearch.trim().toLowerCase();
        if (!query) return guests;
        return guests.filter((guest) =>
            [guest.first_name, guest.last_name, guest.email, guest.phone]
                .filter(Boolean)
                .some((value) => value!.toLowerCase().includes(query)),
        );
    }, [guestSearch, guests]);

    const nights = useMemo(() => {
        if (!checkInDate || !checkOutDate) return 0;
        const start = new Date(`${checkInDate}T00:00:00`);
        const end = new Date(`${checkOutDate}T00:00:00`);
        const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
        return diff > 0 ? diff : 0;
    }, [checkInDate, checkOutDate]);

    const pricePerNight = selectedRoom ? Number(selectedRoom.price_per_night) : 0;
    const totalAmount = nights * pricePerNight;
    const paid = Math.max(0, Number(amountPaid) || 0);
    const remainingBalance = Math.max(0, totalAmount - paid);

    return (
        <>
            <Head title="New Booking" />
            <div className="mx-auto w-full max-w-5xl space-y-8 p-4 sm:p-6 lg:p-8">
                <Heading
                    eyebrow="Reservations"
                    title="New Reservation"
                    description="Select a room, add the guest, and confirm the stay."
                    actions={
                        <Button variant="outline" size="sm" asChild>
                            <Link href={index()}>Reservations</Link>
                        </Button>
                    }
                />

                <Form
                    {...ReservationController.store.form()}
                    options={{ preserveScroll: true }}
                    className="grid gap-10"
                >
                    {({ processing, errors }) => (
                        <>
                            {/* ── Section 1: Room ── */}
                            <section className="grid gap-5">
                                <div className="pb-3 border-b border-border">
                                    <p className="text-[11px] font-semibold tracking-[0.2em] text-brand-gold uppercase">Step 1</p>
                                    <h2 className="mt-1 font-serif text-xl font-normal text-foreground">Select Available Room</h2>
                                    <p className="text-muted-foreground text-sm mt-0.5">
                                        The room is reserved only after confirmation.
                                    </p>
                                </div>

                                <input type="hidden" name="guest_mode" value={guestMode} />

                                {rooms.length === 0 ? (
                                    <div className="border-border rounded-lg border p-4 text-sm">
                                        No available rooms right now.
                                    </div>
                                ) : (
                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {rooms.map((room) => {
                                            const isSelected = String(room.id) === selectedRoomId;
                                            return (
                                                <label
                                                    key={room.id}
                                                    className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                                                        isSelected
                                                            ? 'border-brand-burgundy bg-secondary shadow-[0_4px_20px_rgba(125,24,56,0.12)]'
                                                            : 'border-border hover:border-brand-burgundy/50 hover:shadow-sm'
                                                    }`}
                                                >
                                                    <input
                                                        className="sr-only"
                                                        type="radio"
                                                        name="room_id"
                                                        value={room.id}
                                                        checked={isSelected}
                                                        onChange={() => setSelectedRoomId(String(room.id))}
                                                    />
                                                    <RoomImage
                                                        src={room.image_url}
                                                        alt={`Room ${room.room_number}`}
                                                        className="mb-3 aspect-[16/10] w-full rounded-xl"
                                                    />
                                                    <div className="flex items-start justify-between gap-2">
                                                        <span className="font-medium">
                                                            Room {room.room_number}
                                                        </span>
                                                    </div>
                                                    <div className="text-muted-foreground mt-2 grid gap-0.5 text-sm">
                                                        <span>
                                                            {labelize(room.room_type)} &middot; Floor{' '}
                                                            {room.floor}
                                                        </span>
                                                        <span>Capacity: {room.capacity} guests</span>
                                                        <span className="text-foreground font-medium">
                                                            {formatCurrency(Number(room.price_per_night))}{' '}
                                                            / night
                                                        </span>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                )}
                                <InputError message={errors.room_id} />
                            </section>

                            {/* ── Section 2: Guest ── */}
                            <section className="grid gap-5">
                                <div className="pb-3 border-b border-border">
                                    <p className="text-[11px] font-semibold tracking-[0.2em] text-brand-gold uppercase">Step 2</p>
                                    <h2 className="mt-1 font-serif text-xl font-normal text-foreground">Enter or Select Guest</h2>
                                    <p className="text-muted-foreground text-sm mt-0.5">
                                        Search by name, phone, or email — or add a new guest.
                                    </p>
                                </div>

                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={guestMode === 'existing' ? 'default' : 'outline'}
                                        onClick={() => setGuestMode('existing')}
                                    >
                                        Existing guest
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={guestMode === 'new' ? 'default' : 'outline'}
                                        onClick={() => setGuestMode('new')}
                                    >
                                        New guest
                                    </Button>
                                </div>

                                {guestMode === 'existing' ? (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="guest_search">Search guests</Label>
                                            <Input
                                                id="guest_search"
                                                value={guestSearch}
                                                onChange={(e) => setGuestSearch(e.target.value)}
                                                placeholder="Name, phone, or email"
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="guest_id">Guest</Label>
                                            <select
                                                id="guest_id"
                                                name="guest_id"
                                                required
                                                className="hms-select"
                                            >
                                                <option value="">Select a guest...</option>
                                                {filteredGuests.map((guest) => (
                                                    <option key={guest.id} value={guest.id}>
                                                        {guest.last_name}, {guest.first_name}
                                                        {guest.phone ? ` (${guest.phone})` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.guest_id} />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        {(
                                            [
                                                ['guest_first_name', 'First name', 'text'],
                                                ['guest_last_name', 'Last name', 'text'],
                                                ['guest_email', 'Email', 'email'],
                                                ['guest_phone', 'Phone', 'text'],
                                                ['guest_address', 'Address', 'text'],
                                                ['guest_city', 'City', 'text'],
                                                ['guest_country', 'Country', 'text'],
                                                ['guest_id_number', 'ID number', 'text'],
                                                ['guest_date_of_birth', 'Date of birth', 'date'],
                                            ] as const
                                        ).map(([name, label, type]) => (
                                            <div key={name} className="grid gap-2">
                                                <Label htmlFor={name}>{label}</Label>
                                                <Input
                                                    id={name}
                                                    name={name}
                                                    type={type}
                                                    required={
                                                        name === 'guest_first_name' ||
                                                        name === 'guest_last_name'
                                                    }
                                                />
                                                <InputError message={errors[name]} />
                                            </div>
                                        ))}
                                        <div className="grid gap-2">
                                            <Label htmlFor="guest_id_type">ID type</Label>
                                            <select
                                                id="guest_id_type"
                                                name="guest_id_type"
                                                className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
                                            >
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
                                            <Label htmlFor="guest_notes">Guest notes</Label>
                                            <textarea
                                                id="guest_notes"
                                                name="guest_notes"
                                                rows={2}
                                                className="hms-textarea"
                                            />
                                            <InputError message={errors.guest_notes} />
                                        </div>
                                    </div>
                                )}
                            </section>

                            {/* ── Section 3: Billing ── */}
                            <section className="grid gap-5">
                                <div className="border-border border-b pb-3">
                                    <h2 className="font-semibold">3. Billing and payment</h2>
                                    <p className="text-muted-foreground text-sm">
                                        Payment can be zero and collected later.
                                    </p>
                                </div>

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
                                            min={checkInDate}
                                            value={checkOutDate}
                                            onChange={(e) => setCheckOutDate(e.target.value)}
                                            required
                                        />
                                        <InputError message={errors.check_out_date} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="adults">Adults</Label>
                                        <Input
                                            id="adults"
                                            name="adults"
                                            type="number"
                                            min={1}
                                            defaultValue={1}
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
                                            defaultValue={0}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="amount_paid">Amount paid</Label>
                                        <Input
                                            id="amount_paid"
                                            name="amount_paid"
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            value={amountPaid}
                                            onChange={(e) => setAmountPaid(e.target.value)}
                                        />
                                        <InputError message={errors.amount_paid} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="payment_method">Payment method</Label>
                                        <select
                                            id="payment_method"
                                            name="payment_method"
                                            className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
                                        >
                                            <option value="">Not paid</option>
                                            {paymentMethods.map((method) => (
                                                <option key={method} value={method}>
                                                    {labelize(method)}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError message={errors.payment_method} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="payment_date">Payment date</Label>
                                        <Input
                                            id="payment_date"
                                            name="payment_date"
                                            type="date"
                                            defaultValue={todayStr}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="reference_number">Reference number</Label>
                                        <Input id="reference_number" name="reference_number" />
                                    </div>
                                </div>
                            </section>

                            {/* ── Section 4: Confirm ── */}
                            <section className="grid gap-5">
                                <div className="pb-3 border-b border-border">
                                    <p className="text-[11px] font-semibold tracking-[0.2em] text-brand-gold uppercase">Step 4</p>
                                    <h2 className="mt-1 font-serif text-xl font-normal text-foreground">Confirm Booking</h2>
                                    <p className="text-muted-foreground text-sm mt-0.5">
                                        Review the stay before confirming.
                                    </p>
                                </div>

                                <div className="rounded-2xl border border-border bg-secondary/60 grid gap-5 p-5 text-sm sm:grid-cols-[9rem_1fr]">
                                    {selectedRoom && (
                                        <RoomImage
                                            src={selectedRoom.image_url}
                                            alt={`Room ${selectedRoom.room_number}`}
                                            className="aspect-[4/3] w-full rounded-xl"
                                        />
                                    )}
                                    <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                            Room
                                        </span>
                                        <p className="mt-0.5 font-medium">
                                            {selectedRoom
                                                ? `${selectedRoom.room_number} — ${labelize(selectedRoom.room_type)}`
                                                : 'Select a room'}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                            Stay
                                        </span>
                                        <p className="mt-0.5 font-medium">
                                            {checkInDate} → {checkOutDate} ({nights}{' '}
                                            {nights === 1 ? 'night' : 'nights'})
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                            Room rate
                                        </span>
                                        <p className="mt-0.5 font-medium">
                                            {formatCurrency(pricePerNight)} / night
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                            Total
                                        </span>
                                        <p className="mt-0.5 font-medium">{formatCurrency(totalAmount)}</p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                            Paid
                                        </span>
                                        <p className="mt-0.5 font-medium">{formatCurrency(paid)}</p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                                            Balance
                                        </span>
                                        <p className="mt-0.5 font-medium">
                                            {formatCurrency(remainingBalance)}
                                        </p>
                                    </div>
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="special_requests">Special requests</Label>
                                        <textarea
                                            id="special_requests"
                                            name="special_requests"
                                            rows={2}
                                            placeholder="e.g., Late check-in, extra pillows, quiet room"
                                            className="hms-textarea"
                                        />
                                        <InputError message={errors.special_requests} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="notes">Internal notes</Label>
                                        <textarea
                                            id="notes"
                                            name="notes"
                                            rows={2}
                                            placeholder="Staff notes"
                                            className="hms-textarea"
                                        />
                                        <InputError message={errors.notes} />
                                    </div>
                                </div>
                            </section>

                            {/* Submit */}
                            <div className="flex flex-wrap gap-3">
                                <Button
                                    type="submit"
                                    disabled={processing || !selectedRoomId}
                                >
                                    {processing ? 'Confirming…' : 'Confirm Booking'}
                                </Button>
                                <Button variant="outline" type="button" asChild>
                                    <Link href={index()}>Cancel</Link>
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </div>
        </>
    );
}

CreateReservation.layout = {
    breadcrumbs: [{ title: 'Reservations', href: ReservationController.index() }],
};
