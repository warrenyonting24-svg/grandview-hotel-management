import { Head, Link } from '@inertiajs/react';
import { Layers, Plus } from 'lucide-react';
import { PageShell } from '@/components/page-shell';
import { formatCurrency } from '@/lib/format';
import type { BreadcrumbItem } from '@/types';

type RoomTypeRow = {
    id: number;
    name: string;
    slug: string;
    short_description?: string | null;
    bed_configuration?: string | null;
    size_sqm?: number | null;
    is_active: boolean;
    rooms_count: number;
    amenities_count: number;
    images_count: number;
    rooms_min_price_per_night?: string | number | null;
    rooms_max_capacity?: number | null;
    images?: { id: number; url: string }[];
};

type Props = {
    roomTypes: RoomTypeRow[];
    canManage: boolean;
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Room Types', href: '/admin/room-types' },
];

export default function RoomTypesIndex({ roomTypes, canManage }: Props) {
    return (
        <>
            <Head title="Room Types — Grandview Hotel & Suites" />

            <PageShell width="wide" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="font-serif text-3xl font-semibold tracking-tight">Room Types</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Manage room categories, descriptions, amenities, and photo galleries shown on the booking website.
                        </p>
                    </div>
                    {canManage && (
                        <Link
                            href="/admin/room-types/create"
                            className="inline-flex items-center gap-2 rounded-md bg-[#7D1838] px-4 py-2 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                        >
                            <Plus className="size-4" />
                            Add Room Type
                        </Link>
                    )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {roomTypes.map((type) => (
                        <div key={type.id} className="flex flex-col rounded-xl border border-border bg-card overflow-hidden">
                            <div className="aspect-[16/9] bg-muted">
                                {type.images?.[0] ? (
                                    <img src={type.images[0].url} alt={type.name} className="h-full w-full object-cover" />
                                ) : (
                                    <div className="flex h-full items-center justify-center text-muted-foreground">
                                        <Layers className="size-8" />
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-1 flex-col p-5">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h2 className="font-serif text-xl font-semibold">{type.name}</h2>
                                        <p className="text-xs text-muted-foreground">/{type.slug}</p>
                                    </div>
                                    <span
                                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                            type.is_active
                                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                                : 'bg-muted text-muted-foreground'
                                        }`}
                                    >
                                        {type.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                </div>
                                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                                    {type.short_description || 'No short description set.'}
                                </p>
                                <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                    <span>{type.rooms_count} room(s)</span>
                                    <span>· {type.amenities_count} amenity(ies)</span>
                                    <span>· {type.images_count} photo(s)</span>
                                </div>
                                {type.rooms_min_price_per_night && (
                                    <p className="mt-2 text-sm font-medium text-[#7D1838] dark:text-[#C8A96B]">
                                        From {formatCurrency(type.rooms_min_price_per_night)}/night
                                    </p>
                                )}
                                {canManage && (
                                    <div className="mt-auto pt-4 border-t border-border flex justify-end">
                                        <Link
                                            href={`/admin/room-types/${type.slug}/edit`}
                                            className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                                        >
                                            Edit Category
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </PageShell>
        </>
    );
}

RoomTypesIndex.layout = { breadcrumbs };
