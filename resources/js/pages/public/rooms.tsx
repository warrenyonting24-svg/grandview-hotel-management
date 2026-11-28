import { Link, router } from '@inertiajs/react';
import PublicLayout from '@/layouts/public-layout';
import RoomImage from '@/components/room-image';
import { formatCurrency } from '@/lib/format';

type RoomTypeItem = {
    id: number;
    name: string;
    slug: string;
};

type RoomItem = {
    id: number;
    room_number: string;
    floor: number;
    capacity: number;
    price_per_night: string | number;
    description?: string | null;
    image_url?: string | null;
    room_type?: {
        id: number;
        name: string;
        slug: string;
        amenities?: { id: number; name: string }[];
    } | null;
};

type Props = {
    roomTypes: RoomTypeItem[];
    rooms: RoomItem[];
    filters: {
        type?: string | null;
        guests?: number | null;
    };
};

export default function PublicRooms({ roomTypes, rooms, filters }: Props) {
    return (
        <PublicLayout title="Rooms & Accommodation — Grandview Hotel & Suites">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7D1838] dark:text-[#C8A96B]">
                            Accommodations
                        </p>
                        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                            Rooms &amp; Suites
                        </h1>
                    </div>
                    <Link
                        href="/availability"
                        className="rounded-md bg-[#7D1838] px-4 py-2 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                    >
                        Search by Dates
                    </Link>
                </div>

                {/* Type Filter Pills */}
                <div className="mt-6 flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => router.get('/rooms')}
                        className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                            !filters.type
                                ? 'bg-[#7D1838] text-white dark:bg-[#C8A96B] dark:text-stone-950'
                                : 'border border-border hover:bg-muted'
                        }`}
                    >
                        All Categories
                    </button>
                    {roomTypes.map((type) => (
                        <button
                            key={type.id}
                            type="button"
                            onClick={() => router.get('/rooms', { type: type.slug })}
                            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                                filters.type === type.slug
                                    ? 'bg-[#7D1838] text-white dark:bg-[#C8A96B] dark:text-stone-950'
                                    : 'border border-border hover:bg-muted'
                            }`}
                        >
                            {type.name}
                        </button>
                    ))}
                </div>

                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {rooms.map((room) => (
                        <div
                            key={room.id}
                            className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm"
                        >
                            <div className="aspect-[16/10] w-full overflow-hidden bg-muted">
                                <RoomImage
                                    src={room.image_url}
                                    alt={`Room ${room.room_number}`}
                                    className="h-full w-full object-cover"
                                />
                            </div>
                            <div className="flex flex-1 flex-col p-5">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                            {room.room_type?.name || 'Room'}
                                        </p>
                                        <h2 className="font-serif text-xl font-semibold">
                                            Room {room.room_number}
                                        </h2>
                                    </div>
                                    <p className="text-right text-sm font-semibold text-[#7D1838] dark:text-[#C8A96B]">
                                        {formatCurrency(room.price_per_night)}
                                        <span className="block text-xs font-normal text-muted-foreground">
                                            per night
                                        </span>
                                    </p>
                                </div>

                                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                                    {room.description || 'Well-appointed guest room with modern essentials.'}
                                </p>

                                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                    <span className="rounded-full bg-muted px-2.5 py-1">
                                        Floor {room.floor}
                                    </span>
                                    <span className="rounded-full bg-muted px-2.5 py-1">
                                        Up to {room.capacity} guest(s)
                                    </span>
                                </div>

                                <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/60">
                                    {room.room_type && (
                                        <Link
                                            href={`/rooms/${room.room_type.slug}`}
                                            className="text-sm font-medium text-[#7D1838] hover:underline dark:text-[#C8A96B]"
                                        >
                                            Category Info
                                        </Link>
                                    )}
                                    <Link
                                        href={`/book?room_id=${room.id}`}
                                        className="rounded-md bg-[#7D1838] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                                    >
                                        Book Room
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </PublicLayout>
    );
}
