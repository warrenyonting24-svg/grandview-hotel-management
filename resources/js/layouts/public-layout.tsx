import { Head, Link, usePage } from '@inertiajs/react';
import { Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { ThemeToggle } from '@/components/theme-toggle';
import { useFlashToast } from '@/hooks/use-flash-toast';

type Props = {
    title?: string;
    children: ReactNode;
};

export default function PublicLayout({ title, children }: Props) {
    useFlashToast();
    const { auth, hotelSettings } = usePage().props;
    const [mobileOpen, setMobileOpen] = useState(false);

    const user = auth?.user;
    const isCustomer = user?.role === 'customer';
    const accountHref = user ? (isCustomer ? '/account' : '/dashboard') : '/login';
    const accountLabel = user ? (isCustomer ? 'My Account' : 'Admin Dashboard') : 'Sign In';

    const hotelName = hotelSettings?.hotel_name || 'Grandview Hotel & Suites';
    const address = hotelSettings?.hotel_address || 'Not set';
    const phone = hotelSettings?.contact_phone || 'Not set';
    const email = hotelSettings?.contact_email || 'Not set';

    const navLinks = [
        { label: 'Home', href: '/' },
        { label: 'Rooms & Suites', href: '/rooms' },
        { label: 'Availability', href: '/availability' },
        { label: 'About', href: '/about' },
        { label: 'Contact', href: '/contact' },
    ];

    return (
        <div className="min-h-screen flex flex-col bg-[#F8F5EF] text-[#20242B] antialiased selection:bg-[#7D1838] selection:text-white dark:bg-[#080E18] dark:text-[#E9E2D7] transition-colors duration-200">
            {title && <Head title={title} />}

            <header className="sticky top-0 z-50 border-b border-[#E9E2D7] bg-[#F8F5EF]/90 backdrop-blur-md transition-all dark:border-[#1E2E44] dark:bg-[#080E18]/90">
                <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6 lg:px-12">
                    <Link href="/" className="group flex items-center gap-3 transition-opacity hover:opacity-90">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#C8A96B]/40 bg-[#7D1838] text-white shadow-xs">
                            <span className="font-serif text-lg font-bold text-[#F8F5EF]">G</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="font-serif text-lg font-semibold tracking-[0.18em] text-[#0F1C2E] dark:text-[#F8F5EF]">
                                GRANDVIEW
                            </span>
                            <span className="text-[9px] font-semibold tracking-[0.28em] text-[#C8A96B] uppercase">
                                HOTEL &amp; SUITES
                            </span>
                        </div>
                    </Link>

                    <nav className="hidden md:flex items-center gap-8 text-sm font-medium tracking-wide text-[#20242B]/80 dark:text-[#E9E2D7]/80">
                        {navLinks.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="transition-colors hover:text-[#7D1838] dark:hover:text-[#C8A96B]"
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>

                    <div className="hidden md:flex items-center gap-4">
                        <ThemeToggle />
                        <Link
                            href={accountHref}
                            className="text-sm font-medium text-[#20242B]/80 dark:text-[#E9E2D7]/80 transition-colors hover:text-[#7D1838] dark:hover:text-[#C8A96B]"
                        >
                            {accountLabel}
                        </Link>
                        {!user && (
                            <Link
                                href="/register"
                                className="rounded-full border border-[#E9E2D7] dark:border-[#1E2E44] px-4 py-1.5 text-sm font-medium hover:bg-muted/50"
                            >
                                Register
                            </Link>
                        )}
                        <Link
                            href="/availability"
                            className="rounded-full bg-[#7D1838] px-5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#63122B]"
                        >
                            Book Your Stay
                        </Link>
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileOpen(!mobileOpen)}
                        className="inline-flex items-center justify-center rounded-md p-2 text-foreground md:hidden"
                        aria-label="Toggle navigation"
                    >
                        {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
                    </button>
                </div>

                {mobileOpen && (
                    <div className="border-t border-border bg-background px-4 py-4 md:hidden space-y-3">
                        {navLinks.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="block py-1.5 text-sm font-medium"
                                onClick={() => setMobileOpen(false)}
                            >
                                {item.label}
                            </Link>
                        ))}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                            <Link
                                href={accountHref}
                                className="rounded-md border border-border px-3 py-1.5 text-sm font-medium"
                            >
                                {accountLabel}
                            </Link>
                            <Link
                                href="/availability"
                                className="rounded-md bg-[#7D1838] px-4 py-1.5 text-sm font-medium text-white"
                            >
                                Book Now
                            </Link>
                            <ThemeToggle />
                        </div>
                    </div>
                )}
            </header>

            <main className="flex-1">{children}</main>

            <footer className="border-t border-border bg-muted/30">
                <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
                    <div>
                        <p className="font-serif text-lg font-semibold text-[#7D1838] dark:text-[#C8A96B]">
                            {hotelName}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            {hotelSettings?.about_short || 'Curated comfort, straightforward online reservations, and attentive hospitality.'}
                        </p>
                    </div>
                    <div className="space-y-1.5 text-sm">
                        <p className="font-medium">Explore</p>
                        <div className="flex flex-col gap-1 text-muted-foreground">
                            <Link href="/rooms" className="hover:text-foreground">Rooms &amp; Accommodation</Link>
                            <Link href="/availability" className="hover:text-foreground">Check Availability</Link>
                            <Link href="/about" className="hover:text-foreground">About the Hotel</Link>
                            <Link href="/contact" className="hover:text-foreground">Contact Us</Link>
                        </div>
                    </div>
                    <div className="space-y-1.5 text-sm">
                        <p className="font-medium">Hotel Contact</p>
                        <p className="text-muted-foreground">Address: {address}</p>
                        <p className="text-muted-foreground">Phone: {phone}</p>
                        <p className="text-muted-foreground">Email: {email}</p>
                    </div>
                </div>
                <div className="border-t border-border/60 py-4 text-center text-xs text-muted-foreground">
                    © {new Date().getFullYear()} {hotelName}. All rights reserved.
                </div>
            </footer>
        </div>
    );
}
