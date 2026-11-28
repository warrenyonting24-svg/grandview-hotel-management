import { Head, Link, router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import type { BreadcrumbItem } from '@/types';

type Props = {
    roomType: {
        id: number;
        name: string;
        slug: string;
        short_description?: string | null;
        description?: string | null;
        bed_configuration?: string | null;
        size_sqm?: number | null;
        sort_order: number;
        is_active: boolean;
        amenities: { id: number; name: string }[];
        images: { id: number; url: string; alt_text?: string | null }[];
    } | null;
    amenities: { id: number; name: string }[];
};

export default function RoomTypeEdit({ roomType, amenities }: Props) {
    const isEdit = roomType !== null;
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Room Types', href: '/admin/room-types' },
        { title: isEdit ? roomType.name : 'Create Room Type', href: '#' },
    ];

    const { data, setData, post, processing, errors } = useForm({
        _method: isEdit ? 'patch' : 'post',
        name: roomType?.name ?? '',
        slug: roomType?.slug ?? '',
        short_description: roomType?.short_description ?? '',
        description: roomType?.description ?? '',
        bed_configuration: roomType?.bed_configuration ?? '',
        size_sqm: roomType?.size_sqm ? String(roomType.size_sqm) : '',
        sort_order: String(roomType?.sort_order ?? 0),
        is_active: roomType?.is_active ?? true,
        amenity_ids: roomType?.amenities.map((a) => a.id) ?? ([] as number[]),
        new_amenities: '',
        images: [] as File[],
    });

    const toggleAmenity = (id: number) => {
        if (data.amenity_ids.includes(id)) {
            setData('amenity_ids', data.amenity_ids.filter((x) => x !== id));
        } else {
            setData('amenity_ids', [...data.amenity_ids, id]);
        }
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        const url = isEdit ? `/admin/room-types/${roomType.slug}` : '/admin/room-types';
        post(url, { forceFormData: true });
    };

    return (
        <>
            <Head title={`${isEdit ? `Edit ${roomType.name}` : 'Create Room Type'} — Grandview`} />

            <PageShell narrow className="space-y-6">
                <div className="flex items-center justify-between">
                    <h1 className="font-serif text-3xl font-semibold">
                        {isEdit ? `Edit ${roomType.name}` : 'Create Room Type'}
                    </h1>
                    <Link href="/admin/room-types" className="text-sm text-muted-foreground hover:text-foreground">
                        ← Back to Room Types
                    </Link>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-border bg-card p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="text-sm font-medium">Name</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                        <div>
                            <label className="text-sm font-medium">URL Slug</label>
                            <input
                                type="text"
                                value={data.slug}
                                onChange={(e) => setData('slug', e.target.value)}
                                placeholder="e.g. deluxe"
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                required={isEdit}
                            />
                            <InputError message={errors.slug} />
                        </div>
                        <div>
                            <label className="text-sm font-medium">Bed Configuration</label>
                            <input
                                type="text"
                                value={data.bed_configuration}
                                onChange={(e) => setData('bed_configuration', e.target.value)}
                                placeholder="e.g. 1 King Bed"
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-sm font-medium">Size (sqm)</label>
                                <input
                                    type="number"
                                    value={data.size_sqm}
                                    onChange={(e) => setData('size_sqm', e.target.value)}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Sort Order</label>
                                <input
                                    type="number"
                                    value={data.sort_order}
                                    onChange={(e) => setData('sort_order', e.target.value)}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="text-sm font-medium">Short Description</label>
                        <input
                            type="text"
                            value={data.short_description}
                            onChange={(e) => setData('short_description', e.target.value)}
                            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        />
                    </div>

                    <div>
                        <label className="text-sm font-medium">Full Description</label>
                        <textarea
                            rows={4}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                            type="checkbox"
                            checked={data.is_active}
                            onChange={(e) => setData('is_active', e.target.checked)}
                        />
                        Active on public booking website
                    </label>

                    <div className="space-y-2 border-t border-border pt-4">
                        <label className="text-sm font-medium">Amenities</label>
                        {amenities.length > 0 && (
                            <div className="grid gap-2 sm:grid-cols-3">
                                {amenities.map((amenity) => (
                                    <label key={amenity.id} className="flex items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={data.amenity_ids.includes(amenity.id)}
                                            onChange={() => toggleAmenity(amenity.id)}
                                        />
                                        {amenity.name}
                                    </label>
                                ))}
                            </div>
                        )}
                        <input
                            type="text"
                            value={data.new_amenities}
                            onChange={(e) => setData('new_amenities', e.target.value)}
                            placeholder="Add new amenities (comma-separated, e.g. Wi-Fi, Air Conditioning, Smart TV)"
                            className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        />
                    </div>

                    <div className="space-y-3 border-t border-border pt-4">
                        <label className="text-sm font-medium">Gallery Photos</label>
                        {isEdit && roomType.images.length > 0 && (
                            <div className="grid gap-3 sm:grid-cols-3">
                                {roomType.images.map((img) => (
                                    <div key={img.id} className="relative overflow-hidden rounded-lg border border-border">
                                        <img src={img.url} alt="" className="aspect-[16/10] w-full object-cover" />
                                        <button
                                            type="button"
                                            onClick={() => router.delete(`/admin/room-types/${roomType.slug}/images/${img.id}`)}
                                            className="absolute right-2 top-2 rounded-md bg-background/90 p-1.5 text-destructive shadow hover:bg-background"
                                            title="Remove photo"
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <input
                            type="file"
                            multiple
                            accept=".jpg,.jpeg,.png,.webp"
                            onChange={(e) => setData('images', Array.from(e.target.files ?? []))}
                            className="block w-full text-sm"
                        />
                        <InputError message={errors.images} />
                    </div>

                    <div className="flex justify-end gap-3 pt-2">
                        <Link href="/admin/room-types" className="rounded-md border border-border px-4 py-2 text-sm">
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-[#7D1838] px-5 py-2 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                        >
                            {processing ? 'Saving...' : 'Save Room Type'}
                        </button>
                    </div>
                </form>
            </PageShell>
        </>
    );
}

RoomTypeEdit.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Room Types', href: '/admin/room-types' },
    ],
};
