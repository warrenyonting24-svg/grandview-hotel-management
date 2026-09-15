import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';
import { edit as editAppearance } from '@/routes/appearance';

export default function Appearance() {
    return (
        <>
            <Head title="Appearance settings" />

            <h1 className="sr-only">Appearance settings</h1>

            <div className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
                <Heading
                    variant="small"
                    title="Appearance settings"
                    description="Choose how the app presents across your workspace."
                />

                <div className="rounded-xl border border-border bg-brand-ivory-deep/70 p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">
                            Theme preference
                        </p>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                            Display
                        </span>
                    </div>
                    <AppearanceTabs />
                </div>
            </div>
        </>
    );
}

Appearance.layout = {
    breadcrumbs: [
        {
            title: 'Appearance settings',
            href: editAppearance(),
        },
    ],
};
