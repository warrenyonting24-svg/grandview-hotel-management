import { Head, Link } from '@inertiajs/react';
import { index } from '@/actions/App/Http/Controllers/RoomController';
import Heading from '@/components/heading';
import RoomForm, {
    roomStatusOptions,
    roomTypeOptions,
    type RoomTypeModelOption,
} from '@/components/room-form';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import type { Room, RoomStatus, RoomType } from '@/types';

type Props = {
    room: Room & { room_type_id?: number | null };
    roomTypes: RoomType[];
    roomTypeModels?: RoomTypeModelOption[];
    statuses: RoomStatus[];
};

export default function EditRoom({ room, roomTypes, roomTypeModels = [], statuses }: Props) {
    return (
        <>
            <Head title={`Edit room ${room.room_number}`} />
            <PageShell narrow>
                <Heading
                    eyebrow="Operations"
                    title={`Edit room ${room.room_number}`}
                    description="Update room configuration and status."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()}>Back to rooms</Link>
                        </Button>
                    }
                />
                <div className="border-y border-border bg-card px-4 py-6 sm:px-6 md:py-8">
                    <RoomForm
                        room={room}
                        roomTypes={roomTypeOptions(roomTypes)}
                        roomTypeModels={roomTypeModels}
                        statuses={roomStatusOptions(statuses)}
                    />
                </div>
            </PageShell>
        </>
    );
}

EditRoom.layout = { breadcrumbs: [{ title: 'Rooms', href: index() }] };
