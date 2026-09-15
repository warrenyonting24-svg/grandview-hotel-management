import { Head, Link } from '@inertiajs/react';
import { index } from '@/actions/App/Http/Controllers/GuestController';
import GuestForm, { guestIdTypeOptions } from '@/components/guest-form';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import type { Guest, GuestIdType } from '@/types';

type Props = {
    guest: Guest;
    idTypes: GuestIdType[];
    canToggleStatus: boolean;
};

export default function EditGuest({ guest, idTypes, canToggleStatus }: Props) {
    return (
        <>
            <Head
                title={`Edit ${guest.first_name} ${guest.last_name}`}
            />
            <PageShell narrow className="max-w-3xl">
                <Heading
                    eyebrow="Operations"
                    title={`Edit ${guest.first_name} ${guest.last_name}`}
                    description="Update guest details and active status."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()}>Back to guests</Link>
                        </Button>
                    }
                />
                <div className="rounded-lg border border-border bg-card px-4 py-6 shadow-[0_4px_20px_rgba(15,28,46,0.04)] sm:px-6 md:py-8">
                    <GuestForm
                        guest={guest}
                        idTypes={guestIdTypeOptions(idTypes)}
                        canToggleStatus={canToggleStatus}
                    />
                </div>
            </PageShell>
        </>
    );
}

EditGuest.layout = { breadcrumbs: [{ title: 'Guests', href: index() }] };
