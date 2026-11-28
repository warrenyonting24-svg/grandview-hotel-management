import { Head, Link } from '@inertiajs/react';
import RoomController, {
    index,
} from '@/actions/App/Http/Controllers/RoomController';
import Heading from '@/components/heading';
import RoomForm, {
    roomStatusOptions,
    roomTypeOptions,
    type RoomTypeModelOption,
} from '@/components/room-form';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import type { RoomStatus, RoomType } from '@/types';

type Props = {
    roomTypes: RoomType[];
    roomTypeModels?: RoomTypeModelOption[];
    statuses: RoomStatus[];
};

export default function CreateRoom({ roomTypes, roomTypeModels = [], statuses }: Props) {
    return (
        <>
            <Head title="Add room" />
            <PageShell narrow>
                <Heading
                    eyebrow="Operations"
                    title="Add room"
                    description="Create a room record for hotel inventory."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()}>Back to rooms</Link>
                        </Button>
                    }
                />
                <div className="border-y border-border bg-card px-4 py-6 sm:px-6 md:py-8">
                    <RoomForm
                        roomTypes={roomTypeOptions(roomTypes)}
                        roomTypeModels={roomTypeModels}
                        statuses={roomStatusOptions(statuses)}
                    />
                </div>
            </PageShell>
        </>
    );
}

CreateRoom.layout = {
    breadcrumbs: [{ title: 'Rooms', href: RoomController.index() }],
};
