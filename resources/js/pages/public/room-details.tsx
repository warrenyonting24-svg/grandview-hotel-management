import { Link } from '@inertiajs/react';
import { BedDouble, Check, Maximize2 } from 'lucide-react';
import PublicLayout from '@/layouts/public-layout';
import RoomImage from '@/components/room-image';
import { formatCurrency } from '@/lib/format';

type Props = {
    roomType: {
        id: number;
        name: string;
        slug: string;
        short_description?: string | null;
        description?: string | null;
        bed_configuration?: string | null;
        size_sqm?: number | null;
        amenities: { id: number; name: string }[];
        images: { id: number; url: string; alt_text?: string | null }[];
    };
    rooms: {
        id: number;
        room_number: string;
        floor: number;
        capacity: number;
        price_per_night: string | number;
        description?: string | null;
        image_url?: string | null;
    }[];
};

export default function RoomDetails({ roomType, rooms }: Props) {
    return (
        <PublicLayout title={`${roomType.name} — Grandview Hotel & Suites`}>
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
                <div>
                    <Link href="/rooms" className="text-sm text-muted-foreground hover:text-foreground">
                        ← Back to Rooms &amp; Suites
                    </Link>
                    <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight">{roomType.name}</h1>
                    <p className="mt-3 max-w-3xl text-base text-muted-foreground">
                        {roomType.description || roomType.short_description || 'Comfortable accommodation at Grandview Hotel & Suites.'}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
                        {roomType.bed_configuration && (
                            <span className="inline-flex items-center gap-1.5">
                                <BedDouble className="size-4" />
                                {roomType.bed_configuration}
                            </span>
                        )}
                        {roomType.size_sqm && (
                            <span className="inline-flex items-center gap-1.5">
                                <Maximize2 className="size-4" />
                                {roomType.size_sqm} sqm
                            </span>
                        )}
                    </div>
                </div>

                {roomType.images.length > 0 && (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {roomType.images.map((img) => (
                            <div key={img.id} className="aspect-[16/10] overflow-hidden rounded-xl border border-border bg-muted">
                                <img src={img.url} alt={img.alt_text || roomType.name} className="h-full w-full object-cover" />
                            </div>
                        ))}
                    </div>
                )}

                {roomType.amenities.length > 0 && (
                    <div className="rounded-xl border border-border bg-card p-6">
                        <h2 className="font-serif text-xl font-semibold">Included Amenities</h2>
                        <div className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                            {roomType.amenities.map((amenity) => (
                                <div key={amenity.id} className="flex items-center gap-2 text-sm">
                                    <Check className="size-4 text-emerald-600" />
                                    <span>{amenity.name}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div>
                    <h2 className="font-serif text-2xl font-semibold">Available Rooms in This Category</h2>
                    <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {rooms.map((room) => (
                            <div key={room.id} className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm">
                                <div className="aspect-[16/10] overflow-hidden rounded-lg bg-muted">
                                    <RoomImage src={room.image_url} alt={`Room ${room.room_number}`} className="h-full w-full object-cover" />
                                </div>
                                <div className="mt-4 flex items-center justify-between">
                                    <h3 className="font-serif text-lg font-semibold">Room {room.room_number}</h3>
                                    <span className="font-semibold text-[#7D1838] dark:text-[#C8A96B]">
                                        {formatCurrency(room.price_per_night)}/night
                                    </span>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Floor {room.floor} · Up to {room.capacity} guest(s)
                                </p>
                                <div className="mt-4 pt-3 border-t border-border/60 flex justify-end">
                                    <Link
                                        href={`/availability?room_type_id=${roomType.id}`}
                                        className="rounded-md bg-[#7D1838] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                                    >
                                        Check Dates &amp; Book
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </PublicLayout>
    );
}
