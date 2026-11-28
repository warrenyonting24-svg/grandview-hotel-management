import { Link, usePage } from '@inertiajs/react';
import PublicLayout from '@/layouts/public-layout';

export default function About() {
    const { hotelSettings } = usePage().props;

    return (
        <PublicLayout title="About — Grandview Hotel & Suites">
            <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7D1838] dark:text-[#C8A96B]">
                        Our Story
                    </p>
                    <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight">
                        About {hotelSettings?.hotel_name || 'Grandview Hotel & Suites'}
                    </h1>
                    <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-muted-foreground">
                        {hotelSettings?.about_description || 'Hotel description has not been configured yet. Administrators can update this in System Settings.'}
                    </p>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="rounded-xl border border-border bg-card p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Check-in &amp; Check-out
                        </p>
                        <p className="mt-2 text-sm">
                            Check-in: <span className="font-medium">{hotelSettings?.check_in_time || 'Not set'}</span>
                        </p>
                        <p className="mt-1 text-sm">
                            Check-out: <span className="font-medium">{hotelSettings?.check_out_time || 'Not set'}</span>
                        </p>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Cancellation Policy
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            {hotelSettings?.cancellation_policy || `Free online cancellation up to ${hotelSettings?.cancellation_window_days || '2'} day(s) before check-in.`}
                        </p>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Location
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            {hotelSettings?.hotel_address || 'Not set'}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-3">
                    <Link
                        href="/availability"
                        className="rounded-md bg-[#7D1838] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#65132D] dark:bg-[#C8A96B] dark:text-stone-950"
                    >
                        Check Availability
                    </Link>
                    <Link
                        href="/contact"
                        className="rounded-md border border-border px-5 py-2.5 text-sm font-medium hover:bg-muted"
                    >
                        Contact Us
                    </Link>
                </div>
            </div>
        </PublicLayout>
    );
}
