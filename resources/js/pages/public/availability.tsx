import { Link, router } from '@inertiajs/react';
import { Calendar, Search, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import PublicLayout from '@/layouts/public-layout';
import RoomImage from '@/components/room-image';
import { formatCurrency } from '@/lib/format';

type Props = {
    availableRooms: {
        id: number;
        room_number: string;
        floor: number;
        capacity: number;
        price_per_night: string | number;
        description?: string | null;
        image_url?: string | null;
        room_type?: { id: number; name: string; slug: string } | null;
    }[];
    roomTypes: { id: number; name: string }[];
    nights: number;
    filters: {
        check_in_date: string;
        check_out_date: string;
        guests: number;
        room_type_id?: number | null;
    };
};

export default function Availability({ availableRooms, roomTypes, nights, filters }: Props) {
    const today = new Date().toISOString().slice(0, 10);
    const [checkIn, setCheckIn] = useState(filters.check_in_date);
    const [checkOut, setCheckOut] = useState(filters.check_out_date);
    const [guests, setGuests] = useState(filters.guests || 1);
    const [roomTypeId, setRoomTypeId] = useState(filters.room_type_id ? String(filters.room_type_id) : '');

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        router.get('/availability', {
            check_in_date: checkIn,
            check_out_date: checkOut,
            guests,
            room_type_id: roomTypeId || undefined,
        });
    };

    return (
        <PublicLayout title="Check Room Availability — Grandview Hotel & Suites">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
                <div>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                        Room Availability
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Showing {availableRooms.length} available room(s) for {nights} night(s) and {filters.guests} guest(s).
                    </p>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="grid gap-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
                >
                    <div>
                        <label className="text-xs font-medium uppercase text-muted-foreground">Check-in</label>
                        <div className="mt-1 flex items-center gap-2 rounded-md border border-input px-3 py-2">
                            <Calendar className="size-4 text-muted-foreground" />
                            <input
                                type="date"
                                min={today}
                                value={checkIn}
                                onChange={(e) => setCheckIn(e.target.value)}
                                className="w-full bg-transparent text-sm outline-none"
                                required
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-medium uppercase text-muted-foreground">Check-out</label>
                        <div className="mt-1 flex items-center gap-2 rounded-md border border-input px-3 py-2">
                            <Calendar className="size-4 text-muted-foreground" />
                            <input
                                type="date"
                                min={checkIn}
                                value={checkOut}
                                onChange={(e) => setCheckOut(e.target.value)}
                                className="w-full bg-transparent text-sm outline-none"
                                required
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-medium uppercase text-muted-foreground">Guests</label>
                        <div className="mt-1 flex items-center gap-2 rounded-md border border-input px-3 py-2">
                            <Users className="size-4 text-muted-foreground" />
                            <input
                                type="number"
                                min={1}
                                max={12}
                                value={guests}
                                onChange={(e) => setGuests(Number(e.target.value) || 1)}
                                className="w-full bg-transparent text-sm outline-none"
                                required
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-medium uppercase text-muted-foreground">Room Type</label>
                        <select
                            value={roomTypeId}
                            onChange={(e) => setRoomTypeId(e.target.value)}
                            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none"
                        >
                            <option value="">All Types</option>
                            {roomTypes.map((rt) => (
                                <option key={rt.id} value={rt.id}>
                                    {rt.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-end">
                        <button
                            type="submit"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#7D1838] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                        >
                            <Search className="size-4" />
                            Search
                        </button>
                    </div>
                </form>

                {availableRooms.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-12 text-center">
                        <p className="font-serif text-xl font-medium">No rooms match those criteria</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Try adjusting your dates, reducing guest count, or clearing the room type filter.
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {availableRooms.map((room) => {
                            const totalCost = Number(room.price_per_night) * nights;

                            return (
                                <div
                                    key={room.id}
                                    className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm"
                                >
                                    <div className="aspect-[16/10] bg-muted">
                                        <RoomImage
                                            src={room.image_url}
                                            alt={`Room ${room.room_number}`}
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                    <div className="flex flex-1 flex-col p-5">
                                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                            {room.room_type?.name || 'Room'} · Floor {room.floor}
                                        </p>
                                        <h2 className="mt-0.5 font-serif text-xl font-semibold">
                                            Room {room.room_number}
                                        </h2>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Capacity: up to {room.capacity} guest(s)
                                        </p>
                                        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                                            {room.description || 'Available for your selected dates.'}
                                        </p>

                                        <div className="mt-auto pt-4 border-t border-border/60 flex items-center justify-between">
                                            <div>
                                                <p className="text-sm font-semibold text-[#7D1838] dark:text-[#C8A96B]">
                                                    {formatCurrency(totalCost)} total
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {formatCurrency(room.price_per_night)} × {nights} night(s)
                                                </p>
                                            </div>
                                            <Link
                                                href={`/book?room_id=${room.id}&check_in_date=${checkIn}&check_out_date=${checkOut}&guests=${guests}`}
                                                className="rounded-md bg-[#7D1838] px-4 py-2 text-xs font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                                            >
                                                Select &amp; Book
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </PublicLayout>
    );
}
