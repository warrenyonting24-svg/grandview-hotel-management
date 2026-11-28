import { useForm, usePage } from '@inertiajs/react';
import { Mail, MapPin, Phone } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import PublicLayout from '@/layouts/public-layout';

export default function Contact() {
    const { hotelSettings } = usePage().props;

    const { data, setData, post, processing, errors, reset, wasSuccessful } = useForm({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        post('/contact', {
            onSuccess: () => reset(),
        });
    };

    return (
        <PublicLayout title="Contact — Grandview Hotel & Suites">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="grid gap-10 lg:grid-cols-2">
                    <div className="space-y-6">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7D1838] dark:text-[#C8A96B]">
                                Get in Touch
                            </p>
                            <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight">
                                Contact Grandview Hotel &amp; Suites
                            </h1>
                            <p className="mt-3 text-base text-muted-foreground">
                                Questions about room availability, group bookings, or existing reservations? Send our reservation team a message.
                            </p>
                        </div>

                        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
                            <div className="flex items-start gap-3">
                                <MapPin className="mt-0.5 size-5 text-[#7D1838] dark:text-[#C8A96B]" />
                                <div>
                                    <p className="text-sm font-medium">Address</p>
                                    <p className="text-sm text-muted-foreground">
                                        {hotelSettings?.hotel_address || 'Not set'}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <Phone className="mt-0.5 size-5 text-[#7D1838] dark:text-[#C8A96B]" />
                                <div>
                                    <p className="text-sm font-medium">Phone</p>
                                    <p className="text-sm text-muted-foreground">
                                        {hotelSettings?.contact_phone || 'Not set'}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <Mail className="mt-0.5 size-5 text-[#7D1838] dark:text-[#C8A96B]" />
                                <div>
                                    <p className="text-sm font-medium">Email</p>
                                    <p className="text-sm text-muted-foreground">
                                        {hotelSettings?.contact_email || 'Not set'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
                        <h2 className="font-serif text-2xl font-semibold">Send an Inquiry</h2>

                        {wasSuccessful && (
                            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
                                Your inquiry has been sent to our reservation team.
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium">Full Name</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="block text-sm font-medium">Email</label>
                                <input
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    required
                                />
                                <InputError message={errors.email} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium">Phone (Optional)</label>
                                <input
                                    type="text"
                                    value={data.phone}
                                    onChange={(e) => setData('phone', e.target.value)}
                                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                                <InputError message={errors.phone} />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium">Subject</label>
                            <input
                                type="text"
                                value={data.subject}
                                onChange={(e) => setData('subject', e.target.value)}
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                required
                            />
                            <InputError message={errors.subject} />
                        </div>

                        <div>
                            <label className="block text-sm font-medium">Message</label>
                            <textarea
                                rows={4}
                                value={data.message}
                                onChange={(e) => setData('message', e.target.value)}
                                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                required
                            />
                            <InputError message={errors.message} />
                        </div>

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full rounded-md bg-[#7D1838] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#65132D] disabled:opacity-50 dark:bg-[#C8A96B] dark:text-stone-950"
                        >
                            {processing ? 'Sending...' : 'Send Message'}
                        </button>
                    </form>
                </div>
            </div>
        </PublicLayout>
    );
}
