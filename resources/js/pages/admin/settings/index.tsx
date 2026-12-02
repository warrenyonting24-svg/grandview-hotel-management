import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import type { BreadcrumbItem } from '@/types';

type Props = {
    settings: Record<string, string>;
    canUpdate: boolean;
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'System Settings', href: '/admin/settings' },
];

export default function AdminSettings({ settings, canUpdate }: Props) {
    const { data, setData, put, processing, errors } = useForm(settings);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        put('/admin/settings');
    };

    return (
        <>
            <Head title="System Settings — Grandview Hotel & Suites" />

            <PageShell className="space-y-6">
                <div className="border-b border-border/70 pb-5">
                    <p className="text-[10px] font-semibold tracking-[0.24em] text-brand-gold-text uppercase">
                        Administration
                    </p>
                    <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                        System Settings
                    </h1>
                    <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                        Configure hotel details, booking policies, and customer payment instructions.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
                        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
                            <h2 className="font-serif text-xl font-semibold">Hotel Profile &amp; Contact</h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="text-sm font-medium">Hotel Name</label>
                                <input
                                    type="text"
                                    value={data.hotel_name ?? ''}
                                    onChange={(e) => setData('hotel_name', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    required
                                />
                                <InputError message={errors.hotel_name} />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Contact Email</label>
                                <input
                                    type="email"
                                    value={data.contact_email ?? ''}
                                    onChange={(e) => setData('contact_email', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                                <InputError message={errors.contact_email} />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Contact Phone</label>
                                <input
                                    type="text"
                                    value={data.contact_phone ?? ''}
                                    onChange={(e) => setData('contact_phone', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Hotel Address</label>
                                <input
                                    type="text"
                                    value={data.hotel_address ?? ''}
                                    onChange={(e) => setData('hotel_address', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="text-sm font-medium">Footer Tagline</label>
                            <input
                                type="text"
                                value={data.about_short ?? ''}
                                onChange={(e) => setData('about_short', e.target.value)}
                                disabled={!canUpdate}
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium">About Page Description</label>
                            <textarea
                                rows={4}
                                value={data.about_description ?? ''}
                                onChange={(e) => setData('about_description', e.target.value)}
                                disabled={!canUpdate}
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
                            <h2 className="font-serif text-xl font-semibold">Booking Rules &amp; Policies</h2>
                            <div className="grid gap-4 sm:grid-cols-2 items-end">
                            <div>
                                <label className="text-sm font-medium">Check-in Time</label>
                                <input
                                    type="text"
                                    value={data.check_in_time ?? ''}
                                    onChange={(e) => setData('check_in_time', e.target.value)}
                                    placeholder="e.g. 2:00 PM"
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Check-out Time</label>
                                <input
                                    type="text"
                                    value={data.check_out_time ?? ''}
                                    onChange={(e) => setData('check_out_time', e.target.value)}
                                    placeholder="e.g. 12:00 PM"
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Customer Cancellation Window (days before check-in)</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={data.cancellation_window_days ?? '2'}
                                    onChange={(e) => setData('cancellation_window_days', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Unpaid Pending Hold (hours)</label>
                                <input
                                    type="number"
                                    min={1}
                                    value={data.pending_hold_hours ?? '24'}
                                    onChange={(e) => setData('pending_hold_hours', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Max Stay Nights</label>
                                <input
                                    type="number"
                                    min={1}
                                    value={data.max_stay_nights ?? '30'}
                                    onChange={(e) => setData('max_stay_nights', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Max Advance Booking (days)</label>
                                <input
                                    type="number"
                                    min={1}
                                    value={data.max_advance_booking_days ?? '365'}
                                    onChange={(e) => setData('max_advance_booking_days', e.target.value)}
                                    disabled={!canUpdate}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="text-sm font-medium">Cancellation Policy Text</label>
                            <textarea
                                rows={2}
                                value={data.cancellation_policy ?? ''}
                                onChange={(e) => setData('cancellation_policy', e.target.value)}
                                disabled={!canUpdate}
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            />
                        </div>
                        </div>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-6 space-y-4">
                        <h2 className="font-serif text-xl font-semibold">Customer Payment Instructions</h2>
                        <textarea
                            rows={4}
                            value={data.payment_instructions ?? ''}
                            onChange={(e) => setData('payment_instructions', e.target.value)}
                            placeholder="e.g. GCash: 09XX-XXX-XXXX (Grandview Hotel) or BDO Account #..."
                            disabled={!canUpdate}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        />
                    </div>

                    {canUpdate && (
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md bg-[#7D1838] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                            >
                                {processing ? 'Saving...' : 'Save Settings'}
                            </button>
                        </div>
                    )}
                </form>
            </PageShell>
        </>
    );
}

AdminSettings.layout = { breadcrumbs };
