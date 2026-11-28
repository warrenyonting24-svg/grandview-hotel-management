import { Form } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import RoomController from '@/actions/App/Http/Controllers/RoomController';
import InputError from '@/components/input-error';
import RoomImage from '@/components/room-image';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Room, RoomStatus, RoomType } from '@/types';

export type RoomTypeModelOption = {
    id: number;
    name: string;
    slug: string;
    base_price?: number | string;
    max_occupancy?: number;
};

type Props = {
    room?: Room & { room_type_id?: number | null };
    roomTypes: RoomTypeOption[];
    roomTypeModels?: RoomTypeModelOption[];
    statuses: RoomStatusOption[];
};

type RoomTypeOption = { value: RoomType; label: string };
type RoomStatusOption = { value: RoomStatus; label: string };

const labelize = (value: string) =>
    value
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function RoomForm({ room, roomTypes, roomTypeModels = [], statuses }: Props) {
    const isEditing = room !== undefined;
    const [imagePreview, setImagePreview] = useState<string | null>(
        room?.image_url ?? null,
    );
    const action = isEditing
        ? RoomController.update.form(room.id)
        : RoomController.store.form();

    useEffect(() => {
        return () => {
            if (imagePreview?.startsWith('blob:')) {
                URL.revokeObjectURL(imagePreview);
            }
        };
    }, [imagePreview]);

    return (
        <Form
            {...action}
            options={{ preserveScroll: true }}
            className="grid gap-6"
        >
            {({ processing, errors }) => (
                <>
                    <div className="border-b border-border pb-4">
                        <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-burgundy uppercase">Room information</p>
                        <p className="text-muted-foreground mt-1 text-sm">Keep the room record accurate for reservations and property operations.</p>
                    </div>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="room_number">Room number</Label>
                            <Input
                                id="room_number"
                                name="room_number"
                                defaultValue={room?.room_number}
                                placeholder="101"
                                required
                            />
                            <InputError message={errors.room_number} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor={roomTypeModels.length > 0 ? 'room_type_id' : 'room_type'}>Room type</Label>
                            {roomTypeModels.length > 0 ? (
                                <select
                                    id="room_type_id"
                                    name="room_type_id"
                                    defaultValue={
                                        room?.room_type_id ??
                                        roomTypeModels.find((t) => t.slug === room?.room_type)?.id ??
                                        roomTypeModels[0]?.id
                                    }
                                    className="hms-select"
                                    required
                                >
                                    {roomTypeModels.map((type) => (
                                        <option key={type.id} value={type.id}>
                                            {type.name}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <select
                                    id="room_type"
                                    name="room_type"
                                    defaultValue={
                                        room?.room_type ?? roomTypes[0]?.value
                                    }
                                    className="hms-select"
                                    required
                                >
                                    {roomTypes.map((type) => (
                                        <option key={type.value} value={type.value}>
                                            {type.label}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <InputError message={errors.room_type_id || errors.room_type} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="floor">Floor</Label>
                            <Input
                                id="floor"
                                name="floor"
                                type="number"
                                min="1"
                                defaultValue={room?.floor ?? 1}
                                required
                            />
                            <InputError message={errors.floor} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="capacity">Capacity</Label>
                            <Input
                                id="capacity"
                                name="capacity"
                                type="number"
                                min="1"
                                defaultValue={room?.capacity ?? 1}
                                required
                            />
                            <InputError message={errors.capacity} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="price_per_night">
                                Price per night
                            </Label>
                            <Input
                                id="price_per_night"
                                name="price_per_night"
                                type="number"
                                min="0"
                                step="0.01"
                                defaultValue={room?.price_per_night ?? ''}
                                placeholder="99.00"
                                required
                            />
                            <InputError message={errors.price_per_night} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="status">Status</Label>
                            <select
                                id="status"
                                name="status"
                                defaultValue={
                                    room?.status ?? statuses[0]?.value
                                }
                                className="hms-select"
                                required
                            >
                                {statuses.map((status) => (
                                    <option
                                        key={status.value}
                                        value={status.value}
                                    >
                                        {status.label}
                                    </option>
                                ))}
                            </select>
                            <InputError message={errors.status} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="description">Description</Label>
                        <textarea
                            id="description"
                            name="description"
                            defaultValue={room?.description ?? ''}
                            rows={4}
                            className="hms-textarea resize-y placeholder:text-muted-foreground"
                            placeholder="Optional notes about this room"
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid gap-3 border-t border-border pt-5">
                        <div>
                            <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-burgundy uppercase">Room photo</p>
                            <p className="text-muted-foreground mt-1 text-sm">Add one clear photo to help guests recognize the room.</p>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                            <RoomImage
                                src={imagePreview}
                                alt={room ? `Room ${room.room_number}` : 'Room preview'}
                                className="aspect-[4/3] w-40 shrink-0 rounded-[5px] border border-border"
                            />
                            <div className="grid gap-2">
                                <Label htmlFor="image">Choose room photo</Label>
                                <Input
                                    id="image"
                                    name="image"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        setImagePreview(
                                            file ? URL.createObjectURL(file) : room?.image_url ?? null,
                                        );
                                    }}
                                />
                                <p className="text-muted-foreground text-xs">JPG, PNG, or WebP up to 5 MB.</p>
                                <InputError message={errors.image} />
                            </div>
                        </div>
                    </div>

                    <label className="flex items-center gap-3 text-sm">
                        <input type="hidden" name="is_active" value="0" />
                        <Checkbox
                            id="is_active"
                            name="is_active"
                            value="1"
                            defaultChecked={room?.is_active ?? true}
                        />
                        <span>Room is active</span>
                    </label>
                    <InputError message={errors.is_active} />

                    <div className="flex flex-wrap items-center gap-3">
                        <Button type="submit" disabled={processing}>
                            {processing && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                            {processing
                                ? 'Saving...'
                                : isEditing
                                  ? 'Save changes'
                                  : 'Create room'}
                        </Button>
                        <p className="text-muted-foreground text-sm">
                            {isEditing
                                ? 'Changes are saved to the room record.'
                                : 'Room numbers must be unique.'}
                        </p>
                    </div>
                </>
            )}
        </Form>
    );
}

export function roomTypeOptions(values: RoomType[]): RoomTypeOption[] {
    return values.map((value) => ({ value, label: labelize(value) }));
}

export function roomStatusOptions(values: RoomStatus[]): RoomStatusOption[] {
    return values.map((value) => ({ value, label: labelize(value) }));
}
