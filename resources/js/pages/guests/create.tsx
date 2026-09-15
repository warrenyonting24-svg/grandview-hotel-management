import { Head, Link } from '@inertiajs/react';
import GuestController, {
    index,
} from '@/actions/App/Http/Controllers/GuestController';
import GuestForm, { guestIdTypeOptions } from '@/components/guest-form';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import type { GuestIdType } from '@/types';

type Props = {
    idTypes: GuestIdType[];
};

export default function CreateGuest({ idTypes }: Props) {
    return (
        <>
            <Head title="Add guest" />
            <PageShell narrow className="max-w-3xl">
                <Heading
                    eyebrow="Operations"
                    title="Add guest"
                    description="Create a guest profile for front-desk operations."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()}>Back to guests</Link>
                        </Button>
                    }
                />
                <div className="rounded-lg border border-border bg-card px-4 py-6 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:px-6 md:py-8">
                    <GuestForm idTypes={guestIdTypeOptions(idTypes)} />
                </div>
            </PageShell>
        </>
    );
}

CreateGuest.layout = {
    breadcrumbs: [{ title: 'Guests', href: GuestController.index() }],
};
