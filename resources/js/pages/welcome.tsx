import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Calendar,
    Check,
    Compass,
    Eye,
    Mail,
    MapPin,
    Menu,
    Phone,
    Shield,
    Sparkles,
    Tv,
    Users,
    Utensils,
    Waves,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { create as bookingCreate } from '@/actions/App/Http/Controllers/CustomerBookingController';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { dashboard, login, register } from '@/routes';
import type { Room } from '@/types';

type Props = {
    rooms?: Room[];
};

// Curated high-resolution editorial hospitality imagery
const heroFacadeImage =
    'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=2000&q=85';

const fallbackRoomImages: string[] = [
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80',
];

const experienceImages = [
    {
        title: 'The Grandview Bistro & Wine Cellar',
        category: 'Artisanal Dining',
        description: 'Seasonally inspired menus curated by celebrated culinary masters, paired with vintage cellar selections.',
        image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80',
    },
    {
        title: 'Heated Infinity Panorama Pool',
        category: 'Rest & Wellness',
        description: 'Suspended above the skyline, our temperature-controlled oasis offers restorative waters and private daybeds.',
        image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=80',
    },
    {
        title: 'Private Valet & Concierge Lounge',
        category: 'Bespoke Services',
        description: 'Personalized city itineraries, seamless airport transfers, and 24/7 dedicated concierge assistance.',
        image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80',
    },
];

const formatCurrency = (val: string | number) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const roomTypeSlug = (val: unknown): string => {
    if (typeof val === 'string') return val;
    if (val && typeof val === 'object') {
        const obj = val as { slug?: string; name?: string };
        return obj.slug ?? obj.name ?? '';
    }
    return '';
};

const titleize = (val: unknown) =>
    roomTypeSlug(val).replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function Welcome({ rooms = [] }: Props) {
    const { auth } = usePage().props;
    const [menuOpen, setMenuOpen] = useState(false);

    // Booking search form state
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [checkInDate, setCheckInDate] = useState(today.toISOString().split('T')[0]);
    const [checkOutDate, setCheckOutDate] = useState(tomorrow.toISOString().split('T')[0]);
    const [adults, setAdults] = useState('2');
    const [roomTypeFilter, setRoomTypeFilter] = useState('');

    const handleCheckAvailability = (e: React.FormEvent) => {
        e.preventDefault();
        if (auth.user?.role === 'customer') {
            const url = bookingCreate.url({
                query: {
                    check_in_date: checkInDate,
                    check_out_date: checkOutDate,
                    adults: adults,
                },
            });
            router.visit(url);

            return;
        }

        router.visit('/availability', {
            data: {
                check_in_date: checkInDate,
                check_out_date: checkOutDate,
                guests: adults,
            },
        });
    };

    const closeMenu = () => setMenuOpen(false);

    // Filter displayed rooms if user selected a filter
    const displayedRooms = roomTypeFilter
        ? rooms.filter((r) => roomTypeSlug(r.room_type).toLowerCase() === roomTypeFilter.toLowerCase())
        : rooms;

    return (
        <>
            <Head title="Grandview Hotel & Suites — Luxury Accommodations" />

            <div className="min-h-screen bg-[#F8F5EF] text-[#20242B] antialiased selection:bg-[#7D1838] selection:text-white dark:bg-[#080E18] dark:text-[#E9E2D7] transition-colors duration-200">
                {/* ── Top Navigation Bar ── */}
                <header className="sticky top-0 z-50 border-b border-[#E9E2D7] bg-[#F8F5EF]/90 backdrop-blur-md transition-all dark:border-[#1E2E44] dark:bg-[#080E18]/90">
                    <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6 lg:px-12">
                        {/* Logo / Brand Wordmark */}
                        <Link
                            href="/"
                            className="group flex items-center gap-3 transition-opacity hover:opacity-90"
                            aria-label="Grandview Hotel & Suites Home"
                            onClick={closeMenu}
                        >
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

                        {/* Center Desktop Navigation */}
                        <nav
                            className="hidden items-center gap-8 text-sm font-medium tracking-wide text-[#20242B]/80 dark:text-[#E9E2D7]/80 md:flex"
                            aria-label="Main Navigation"
                        >
                            <Link href="/" className="text-[#7D1838] dark:text-[#C8A96B] transition-colors">
                                Home
                            </Link>
                            <a href="#rooms" className="transition-colors hover:text-[#7D1838] dark:hover:text-[#C8A96B]">
                                Rooms &amp; Suites
                            </a>
                            <a href="#experiences" className="transition-colors hover:text-[#7D1838] dark:hover:text-[#C8A96B]">
                                Experiences
                            </a>
                            <a href="#amenities" className="transition-colors hover:text-[#7D1838] dark:hover:text-[#C8A96B]">
                                Amenities
                            </a>
                            <a href="#contact" className="transition-colors hover:text-[#7D1838] dark:hover:text-[#C8A96B]">
                                Contact
                            </a>
                        </nav>

                        {/* Right Auth & CTA */}
                        <div className="hidden items-center gap-4 md:flex">
                            <ThemeToggle />
                            {auth.user ? (
                                <Button
                                    asChild
                                    size="sm"
                                    className="rounded-full bg-[#0F1C2E] px-5 text-white hover:bg-[#16273D] dark:bg-[#16273D] dark:hover:bg-[#1E3452] shadow-xs cursor-pointer"
                                >
                                    <Link href={auth.user.role === 'customer' ? '/account' : dashboard()}>
                                        {auth.user.role === 'customer' ? 'My Account' : 'Dashboard'}
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Link
                                        href={login()}
                                        className="text-sm font-medium text-[#20242B]/80 dark:text-[#E9E2D7]/80 transition-colors hover:text-[#7D1838] dark:hover:text-[#C8A96B]"
                                    >
                                        Log in
                                    </Link>
                                    <Button
                                        asChild
                                        size="sm"
                                        className="rounded-full bg-[#7D1838] px-5 font-medium text-white shadow-xs hover:bg-[#63122B] cursor-pointer"
                                    >
                                        <a href="#booking-search">Book Your Stay</a>
                                    </Button>
                                </>
                            )}
                        </div>

                        {/* Mobile Menu Trigger */}
                        <div className="flex items-center gap-2 md:hidden">
                            <ThemeToggle />
                            <button
                                type="button"
                                className="flex size-10 items-center justify-center rounded-xl border border-[#E9E2D7] bg-white dark:border-[#1E2E44] dark:bg-[#0F1C2E] text-[#0F1C2E] dark:text-[#F8F5EF] shadow-xs cursor-pointer"
                                aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
                                aria-expanded={menuOpen}
                                onClick={() => setMenuOpen((open) => !open)}
                            >
                                {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
                            </button>
                        </div>
                    </div>

                    {/* Mobile Dropdown Menu */}
                    {menuOpen && (
                        <div className="border-t border-[#E9E2D7] bg-[#F8F5EF] dark:border-[#1E2E44] dark:bg-[#080E18] px-6 py-6 md:hidden">
                            <nav className="flex flex-col gap-4 text-base font-medium">
                                <Link
                                    href="/"
                                    className="text-[#7D1838] dark:text-[#C8A96B]"
                                    onClick={closeMenu}
                                >
                                    Home
                                </Link>
                                <a
                                    href="#rooms"
                                    className="text-[#20242B]/80 dark:text-[#E9E2D7]/80 hover:text-[#7D1838] dark:hover:text-[#C8A96B]"
                                    onClick={closeMenu}
                                >
                                    Rooms &amp; Suites
                                </a>
                                <a
                                    href="#experiences"
                                    className="text-[#20242B]/80 dark:text-[#E9E2D7]/80 hover:text-[#7D1838] dark:hover:text-[#C8A96B]"
                                    onClick={closeMenu}
                                >
                                    Experiences
                                </a>
                                <a
                                    href="#amenities"
                                    className="text-[#20242B]/80 dark:text-[#E9E2D7]/80 hover:text-[#7D1838] dark:hover:text-[#C8A96B]"
                                    onClick={closeMenu}
                                >
                                    Amenities
                                </a>
                                <a
                                    href="#contact"
                                    className="text-[#20242B]/80 dark:text-[#E9E2D7]/80 hover:text-[#7D1838] dark:hover:text-[#C8A96B]"
                                    onClick={closeMenu}
                                >
                                    Contact
                                </a>

                                <div className="mt-4 flex flex-col gap-3 border-t border-[#E9E2D7] dark:border-[#1E2E44] pt-5">
                                    {auth.user ? (
                                        <Button
                                            asChild
                                            className="w-full rounded-full bg-[#0F1C2E] dark:bg-[#16273D] text-white cursor-pointer"
                                        >
                                            <Link href={dashboard()}>Dashboard</Link>
                                        </Button>
                                    ) : (
                                        <>
                                            <Button
                                                asChild
                                                variant="outline"
                                                className="w-full rounded-full border-[#E9E2D7] dark:border-[#1E2E44] text-[#0F1C2E] dark:text-[#F8F5EF] cursor-pointer"
                                            >
                                                <Link href={login()}>Log in</Link>
                                            </Button>
                                            <Button
                                                asChild
                                                className="w-full rounded-full bg-[#7D1838] text-white hover:bg-[#63122B] cursor-pointer"
                                                onClick={closeMenu}
                                            >
                                                <a href="#booking-search">Book Your Stay</a>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </nav>
                        </div>
                    )}
                </header>

                <main>
                    {/* ── Hero Architectural Banner Section ── */}
                    <section className="relative mx-auto w-full max-w-7xl px-4 pt-6 pb-8 sm:px-6 lg:px-8">
                        {/* Grand Curved Image Container (Reference Aesthetic) */}
                        <div className="relative min-h-[500px] sm:min-h-[560px] lg:min-h-[620px] w-full overflow-hidden rounded-[28px] sm:rounded-[36px] border border-[#E9E2D7]/80 bg-[#0F1C2E] shadow-[0_16px_50px_rgba(15,28,46,0.08)]">
                            <img
                                src={heroFacadeImage}
                                alt="Grandview Hotel & Suites architecture exterior"
                                className="absolute inset-0 h-full w-full object-cover object-center brightness-[0.88] contrast-[1.04]"
                            />
                            {/* Rich Duotone Gradient Overlay */}
                            <div className="absolute inset-0 bg-gradient-to-t from-[#0F1C2E]/95 via-[#0F1C2E]/50 to-black/25" />

                            {/* Centered Editorial Title & Subtitle */}
                            <div className="relative z-10 flex h-full min-h-[500px] sm:min-h-[560px] lg:min-h-[620px] flex-col items-center justify-center px-6 text-center text-white pb-24 sm:pb-28">
                                <div className="inline-flex items-center gap-2 rounded-full border border-[#C8A96B]/40 bg-black/35 px-4 py-1.5 text-xs font-semibold tracking-[0.24em] text-[#C8A96B] uppercase backdrop-blur-md">
                                    <Sparkles className="size-3.5" />
                                    A Calm Boutique Sanctuary
                                </div>

                                <h1 className="mt-6 max-w-4xl font-serif text-4xl font-medium tracking-tight text-[#F8F5EF] sm:text-5xl lg:text-6xl/tight">
                                    Browse Rooms, Suites <br />
                                    <span className="italic font-light text-[#E9E2D7]">
                                        &amp; Stays with Ease
                                    </span>
                                </h1>

                                <p className="mt-5 max-w-2xl text-sm leading-relaxed text-[#F8F5EF]/80 sm:text-base">
                                    Impeccably tailored comfort, bespoke hospitality, and tranquil architectural spaces designed for unhurried rest in the heart of the city.
                                </p>
                            </div>
                        </div>

                        {/* ── Floating Booking Search Pill Bar (Inspired by Reference) ── */}
                        <div
                            id="booking-search"
                            className="relative z-20 -mt-16 sm:-mt-20 mx-auto w-full max-w-5xl px-2 sm:px-4"
                        >
                            <form
                                onSubmit={handleCheckAvailability}
                                className="flex flex-col gap-3 rounded-3xl sm:rounded-full border border-[#E9E2D7] dark:border-[#1E2E44] bg-white/95 dark:bg-[#0F1C2E]/95 p-3.5 sm:p-3 shadow-[0_12px_40px_rgba(15,28,46,0.12)] backdrop-blur-md sm:flex-row sm:items-center sm:gap-2 transition-colors"
                            >
                                {/* Check-In Date */}
                                <div className="flex flex-1 items-center gap-3 px-4 py-2 sm:border-r sm:border-[#E9E2D7] dark:sm:border-[#1E2E44]">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F8F5EF] dark:bg-[#16273D] text-[#7D1838] dark:text-[#C8A96B]">
                                        <Calendar className="size-4" />
                                    </div>
                                    <div className="flex-1">
                                        <label
                                            htmlFor="hero-check-in"
                                            className="block text-[10px] font-semibold tracking-[0.18em] text-[#606873] dark:text-[#9BA3AF] uppercase"
                                        >
                                            Check-In
                                        </label>
                                        <input
                                            id="hero-check-in"
                                            type="date"
                                            value={checkInDate}
                                            min={today.toISOString().split('T')[0]}
                                            onChange={(e) => setCheckInDate(e.target.value)}
                                            className="w-full border-none bg-transparent p-0 text-sm font-medium text-[#20242B] dark:text-[#F8F5EF] outline-none cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Check-Out Date */}
                                <div className="flex flex-1 items-center gap-3 px-4 py-2 sm:border-r sm:border-[#E9E2D7] dark:sm:border-[#1E2E44]">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F8F5EF] dark:bg-[#16273D] text-[#7D1838] dark:text-[#C8A96B]">
                                        <Calendar className="size-4" />
                                    </div>
                                    <div className="flex-1">
                                        <label
                                            htmlFor="hero-check-out"
                                            className="block text-[10px] font-semibold tracking-[0.18em] text-[#606873] dark:text-[#9BA3AF] uppercase"
                                        >
                                            Check-Out
                                        </label>
                                        <input
                                            id="hero-check-out"
                                            type="date"
                                            value={checkOutDate}
                                            min={checkInDate}
                                            onChange={(e) => setCheckOutDate(e.target.value)}
                                            className="w-full border-none bg-transparent p-0 text-sm font-medium text-[#20242B] dark:text-[#F8F5EF] outline-none cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Guests */}
                                <div className="flex flex-1 items-center gap-3 px-4 py-2 sm:border-r sm:border-[#E9E2D7] dark:sm:border-[#1E2E44]">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F8F5EF] dark:bg-[#16273D] text-[#7D1838] dark:text-[#C8A96B]">
                                        <Users className="size-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <label
                                            htmlFor="hero-guests"
                                            className="block text-[10px] font-semibold tracking-[0.18em] text-[#606873] dark:text-[#9BA3AF] uppercase"
                                        >
                                            Guests
                                        </label>
                                        <Select value={adults} onValueChange={setAdults}>
                                            <SelectTrigger
                                                id="hero-guests"
                                                className="h-auto w-full border-none bg-transparent p-0 text-sm font-medium text-[#20242B] dark:text-[#F8F5EF] shadow-none focus-visible:ring-0 focus:ring-0 cursor-pointer [&>svg]:text-[#606873] dark:[&>svg]:text-[#9BA3AF]"
                                            >
                                                <SelectValue placeholder="Guests" />
                                            </SelectTrigger>
                                            <SelectContent className="bg-white dark:bg-[#0F1C2E] border border-[#E9E2D7] dark:border-[#1E2E44] text-[#20242B] dark:text-[#F8F5EF] shadow-xl rounded-xl z-50">
                                                <SelectItem value="1" className="cursor-pointer focus:bg-[#F8F5EF] dark:focus:bg-[#16273D] focus:text-[#7D1838] dark:focus:text-[#C8A96B]">1 Guest</SelectItem>
                                                <SelectItem value="2" className="cursor-pointer focus:bg-[#F8F5EF] dark:focus:bg-[#16273D] focus:text-[#7D1838] dark:focus:text-[#C8A96B]">2 Guests</SelectItem>
                                                <SelectItem value="3" className="cursor-pointer focus:bg-[#F8F5EF] dark:focus:bg-[#16273D] focus:text-[#7D1838] dark:focus:text-[#C8A96B]">3 Guests</SelectItem>
                                                <SelectItem value="4" className="cursor-pointer focus:bg-[#F8F5EF] dark:focus:bg-[#16273D] focus:text-[#7D1838] dark:focus:text-[#C8A96B]">4+ Guests</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {/* Submit Pill Action Button */}
                                <div className="sm:pr-1">
                                    <button
                                        type="submit"
                                        className="w-full sm:w-auto inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#0F1C2E] dark:bg-[#7D1838] px-8 text-sm font-semibold tracking-wide text-white transition-all duration-200 hover:bg-[#7D1838] dark:hover:bg-[#962247] active:scale-[0.98] shadow-sm cursor-pointer"
                                    >
                                        Check Availability
                                        <ArrowRight className="size-4" />
                                    </button>
                                </div>
                            </form>
                        </div>

                        {/* ── Highlights / Amenity Capsule Strip (From Reference) ── */}
                        <div className="mt-8 mx-auto w-full max-w-5xl">
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-2xl sm:rounded-full border border-[#E9E2D7] dark:border-[#1E2E44] bg-white/80 dark:bg-[#0F1C2E]/80 p-3 sm:p-4 shadow-[0_4px_24px_rgba(15,28,46,0.03)] backdrop-blur-sm transition-colors">
                                <div className="flex items-center gap-3 px-3 py-1.5">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0F1C2E] dark:bg-[#16273D] text-[#C8A96B]">
                                        <Waves className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-[#0F1C2E] dark:text-[#F8F5EF]">Harbor Panorama</p>
                                        <p className="truncate text-[11px] text-[#606873] dark:text-[#9BA3AF]">Skyline Terraces</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 px-3 py-1.5">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0F1C2E] dark:bg-[#16273D] text-[#C8A96B]">
                                        <Compass className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-[#0F1C2E] dark:text-[#F8F5EF]">Signature Suites</p>
                                        <p className="truncate text-[11px] text-[#606873] dark:text-[#9BA3AF]">Italian Linens</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 px-3 py-1.5">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0F1C2E] dark:bg-[#16273D] text-[#C8A96B]">
                                        <Utensils className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-[#0F1C2E] dark:text-[#F8F5EF]">The Grand Bistro</p>
                                        <p className="truncate text-[11px] text-[#606873] dark:text-[#9BA3AF]">Artisanal Menus</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 px-3 py-1.5">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0F1C2E] dark:bg-[#16273D] text-[#C8A96B]">
                                        <Sparkles className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-[#0F1C2E] dark:text-[#F8F5EF]">Rest &amp; Spa</p>
                                        <p className="truncate text-[11px] text-[#606873] dark:text-[#9BA3AF]">Holistic Oasis</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* ── Section: Browse Rooms & Suites (Reference Design Grid) ── */}
                    <section id="rooms" className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10">
                        {/* Section Header */}
                        <div className="text-center space-y-3 mb-14">
                            <p className="text-[11px] font-semibold tracking-[0.24em] text-[#C8A96B] uppercase">
                                Curated Accommodations
                            </p>
                            <h2 className="font-serif text-3xl font-medium tracking-tight text-[#0F1C2E] dark:text-[#F8F5EF] sm:text-4xl lg:text-5xl">
                                Browse the Suites
                            </h2>
                            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#606873] dark:text-[#9BA3AF]">
                                Every room is an architectural sanctuary crafted with organic materials, bespoke oak furnishings, and calm natural light.
                            </p>

                            {/* Category Filter Pills */}
                            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                                {[
                                    { label: 'All Accommodations', value: '' },
                                    { label: 'Single', value: 'single' },
                                    { label: 'Twin', value: 'twin' },
                                    { label: 'Double', value: 'double' },
                                    { label: 'Deluxe', value: 'deluxe' },
                                    { label: 'Suite', value: 'suite' },
                                ].map((tab) => (
                                    <button
                                        key={tab.value}
                                        type="button"
                                        onClick={() => setRoomTypeFilter(tab.value)}
                                        className={`rounded-full px-5 py-2 text-xs font-semibold tracking-wide transition-all duration-200 cursor-pointer ${
                                            roomTypeFilter === tab.value
                                                ? 'bg-[#0F1C2E] dark:bg-[#7D1838] text-[#F8F5EF] shadow-xs'
                                                : 'border border-[#E9E2D7] dark:border-[#1E2E44] bg-white dark:bg-[#0F1C2E] text-[#20242B]/75 dark:text-[#E9E2D7]/75 hover:border-[#C8A96B] hover:text-[#0F1C2E] dark:hover:text-white'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Room Cards Grid (Authoritative Database Rooms) */}
                        {displayedRooms.length === 0 ? (
                            <div className="rounded-3xl border border-[#E9E2D7] dark:border-[#1E2E44] bg-white dark:bg-[#0F1C2E] p-12 text-center shadow-xs">
                                <p className="font-serif text-2xl text-[#0F1C2E] dark:text-[#F8F5EF]">No rooms found</p>
                                <p className="mt-2 text-sm text-[#606873] dark:text-[#9BA3AF]">
                                    Please adjust your filter or contact our concierge for customized arrangements.
                                </p>
                            </div>
                        ) : (
                            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                                {displayedRooms.map((room, index) => {
                                    const roomImg =
                                        room.image_url ||
                                        (room.image_path ? `/storage/${room.image_path}` : fallbackRoomImages[index % fallbackRoomImages.length]);
                                    return (
                                        <article
                                            key={room.id}
                                            className="group flex flex-col overflow-hidden rounded-[24px] border border-[#E9E2D7] dark:border-[#1E2E44] bg-white dark:bg-[#0F1C2E] shadow-[0_4px_24px_rgba(15,28,46,0.03)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_36px_rgba(15,28,46,0.08)]"
                                        >
                                            {/* Image with Aspect Ratio and Zoom */}
                                            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E9E2D7] dark:bg-[#16273D]">
                                                <img
                                                    src={roomImg}
                                                    alt={`Room ${room.room_number}`}
                                                    loading="lazy"
                                                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                                />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60" />

                                                {/* Top Badges */}
                                                <div className="absolute top-4 left-4 flex items-center gap-2">
                                                    <span className="rounded-full bg-black/60 px-3 py-1 text-[10px] font-semibold tracking-wider text-white backdrop-blur-md uppercase">
                                                        Floor {room.floor}
                                                    </span>
                                                </div>

                                                <div className="absolute top-4 right-4">
                                                    <span className="rounded-full bg-white/95 dark:bg-[#0F1C2E]/95 px-3 py-1 text-[11px] font-semibold text-[#0F1C2E] dark:text-[#F8F5EF] shadow-xs backdrop-blur-md">
                                                        Room {room.room_number}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Card Content Details */}
                                            <div className="flex flex-1 flex-col justify-between p-6">
                                                <div>
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div>
                                                            <h3 className="font-serif text-xl font-medium text-[#0F1C2E] dark:text-[#F8F5EF] group-hover:text-[#7D1838] dark:group-hover:text-[#C8A96B] transition-colors">
                                                                {roomTypeSlug(room.room_type).toLowerCase() === 'suite'
                                                                    ? `${titleize(room.room_type)} Suite`
                                                                    : `${titleize(room.room_type)} Room`}
                                                            </h3>
                                                            <p className="mt-1 text-xs text-[#606873] dark:text-[#9BA3AF]">
                                                                Up to {room.capacity} {room.capacity === 1 ? 'Guest' : 'Guests'} · Floor {room.floor}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {room.description && (
                                                        <p className="mt-3 text-xs leading-relaxed text-[#606873] dark:text-[#9BA3AF] line-clamp-2">
                                                            {room.description}
                                                        </p>
                                                    )}
                                                </div>

                                                {/* Pricing & Booking Action */}
                                                <div className="mt-6 flex items-center justify-between border-t border-[#E9E2D7]/80 dark:border-[#1E2E44] pt-4">
                                                    <div>
                                                        <span className="text-[10px] font-semibold tracking-wider text-[#606873] dark:text-[#9BA3AF] uppercase">
                                                            From
                                                        </span>
                                                        <p className="font-serif text-xl font-semibold text-[#0F1C2E] dark:text-[#F8F5EF]">
                                                            {formatCurrency(room.price_per_night)}
                                                            <span className="text-xs font-normal text-[#606873] dark:text-[#9BA3AF]"> / night</span>
                                                        </p>
                                                    </div>

                                                    <Button
                                                        asChild
                                                        size="sm"
                                                        className="rounded-full bg-[#0F1C2E] dark:bg-[#7D1838] px-5 font-medium text-white hover:bg-[#7D1838] dark:hover:bg-[#962247] transition-colors shadow-xs cursor-pointer"
                                                    >
                                                        <Link
                                                            href={bookingCreate.url({
                                                                query: {
                                                                    room_id: String(room.id),
                                                                    check_in_date: checkInDate,
                                                                    check_out_date: checkOutDate,
                                                                    adults: adults,
                                                                },
                                                            })}
                                                        >
                                                            Book Now
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {/* ── Section: The Grandview Experience ── */}
                    <section id="experiences" className="border-t border-[#E9E2D7] dark:border-[#1E2E44] bg-[#EFEAE1]/50 dark:bg-[#0B1523]/80 py-20 lg:py-28">
                        <div className="mx-auto w-full max-w-7xl px-6 lg:px-10">
                            <div className="text-center space-y-3 mb-16">
                                <p className="text-[11px] font-semibold tracking-[0.24em] text-[#7D1838] dark:text-[#E25C80] uppercase">
                                    Bespoke Hospitality
                                </p>
                                <h2 className="font-serif text-3xl font-medium tracking-tight text-[#0F1C2E] dark:text-[#F8F5EF] sm:text-4xl lg:text-5xl">
                                    The Grandview Experience
                                </h2>
                                <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#606873] dark:text-[#9BA3AF]">
                                    Curated touches that transform a night away into an unforgettable memory of quiet indulgence.
                                </p>
                            </div>

                            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                                {experienceImages.map((item, idx) => (
                                    <div
                                        key={idx}
                                        className="group overflow-hidden rounded-[24px] border border-[#E9E2D7] dark:border-[#1E2E44] bg-white dark:bg-[#0F1C2E] shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                                    >
                                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E9E2D7] dark:bg-[#16273D]">
                                            <img
                                                src={item.image}
                                                alt={item.title}
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                            />
                                            <div className="absolute top-4 left-4">
                                                <span className="rounded-full bg-[#0F1C2E]/80 px-3.5 py-1 text-[10px] font-semibold tracking-wider text-[#C8A96B] backdrop-blur-md uppercase">
                                                    {item.category}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="p-6">
                                            <h3 className="font-serif text-xl font-medium text-[#0F1C2E] dark:text-[#F8F5EF]">
                                                {item.title}
                                            </h3>
                                            <p className="mt-2 text-xs leading-relaxed text-[#606873] dark:text-[#9BA3AF]">
                                                {item.description}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* ── Section: Amenities & Services ── */}
                    <section id="amenities" className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10 lg:py-24">
                        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
                            <div className="lg:col-span-5 space-y-5">
                                <p className="text-[11px] font-semibold tracking-[0.24em] text-[#C8A96B] uppercase">
                                    Hotel Amenities
                                </p>
                                <h2 className="font-serif text-3xl font-medium tracking-tight text-[#0F1C2E] dark:text-[#F8F5EF] sm:text-4xl">
                                    Every comfort, meticulously considered.
                                </h2>
                                <p className="text-sm leading-relaxed text-[#606873] dark:text-[#9BA3AF]">
                                    From high-speed fiber connectivity to curated in-room dining, our boutique amenities support both productive journeys and restful stays.
                                </p>

                                <div className="grid grid-cols-2 gap-4 pt-2">
                                    {[
                                        'High-Speed Wi-Fi',
                                        'Heated Lap Pool',
                                        '24/7 Room Dining',
                                        'Fitness Pavilion',
                                        'Valet Parking',
                                        'Dedicated Concierge',
                                    ].map((amenity, i) => (
                                        <div key={i} className="flex items-center gap-2 text-xs font-medium text-[#0F1C2E] dark:text-[#E9E2D7]">
                                            <div className="flex size-5 items-center justify-center rounded-full bg-[#7D1838]/10 dark:bg-[#7D1838]/25 text-[#7D1838] dark:text-[#E25C80]">
                                                <Check className="size-3" />
                                            </div>
                                            {amenity}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="relative lg:col-span-7">
                                <div className="overflow-hidden rounded-[28px] border border-[#E9E2D7] dark:border-[#1E2E44] bg-white dark:bg-[#0F1C2E] shadow-md">
                                    <img
                                        src="https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80"
                                        alt="Grandview Hotel Poolside Suite view"
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* ── Section: Contact & Concierge ── */}
                    <section id="contact" className="border-t border-[#E9E2D7] dark:border-[#1E2E44] bg-white dark:bg-[#080E18] py-20 lg:py-24 transition-colors">
                        <div className="mx-auto w-full max-w-7xl px-6 lg:px-10">
                            <div className="grid gap-12 lg:grid-cols-12">
                                <div className="lg:col-span-5 space-y-4">
                                    <p className="text-[11px] font-semibold tracking-[0.24em] text-[#7D1838] dark:text-[#E25C80] uppercase">
                                        Reservations &amp; Inquiries
                                    </p>
                                    <h2 className="font-serif text-3xl font-medium tracking-tight text-[#0F1C2E] dark:text-[#F8F5EF] sm:text-4xl">
                                        We invite you to experience Grandview.
                                    </h2>
                                    <p className="text-sm leading-relaxed text-[#606873] dark:text-[#9BA3AF]">
                                        Our concierge and reservations team is at your disposal for customized bookings, event inquiries, and private suite arrangements.
                                    </p>
                                </div>

                                <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
                                    <div className="rounded-2xl border border-[#E9E2D7] dark:border-[#1E2E44] bg-[#F8F5EF] dark:bg-[#0F1C2E] p-6 space-y-3">
                                        <div className="flex size-10 items-center justify-center rounded-full bg-[#0F1C2E] dark:bg-[#16273D] text-[#C8A96B]">
                                            <Phone className="size-4" />
                                        </div>
                                        <h3 className="font-serif text-lg font-medium text-[#0F1C2E] dark:text-[#F8F5EF]">Telephone Concierge</h3>
                                        <p className="text-xs text-[#606873] dark:text-[#9BA3AF] leading-relaxed">
                                            Immediate assistance for booking consultations and guest requests.
                                        </p>
                                        <p className="font-mono text-sm font-semibold text-[#7D1838] dark:text-[#E25C80]">+63 (02) 8800-4726</p>
                                    </div>

                                    <div className="rounded-2xl border border-[#E9E2D7] dark:border-[#1E2E44] bg-[#F8F5EF] dark:bg-[#0F1C2E] p-6 space-y-3">
                                        <div className="flex size-10 items-center justify-center rounded-full bg-[#0F1C2E] dark:bg-[#16273D] text-[#C8A96B]">
                                            <Mail className="size-4" />
                                        </div>
                                        <h3 className="font-serif text-lg font-medium text-[#0F1C2E] dark:text-[#F8F5EF]">Email Concierge</h3>
                                        <p className="text-xs text-[#606873] dark:text-[#9BA3AF] leading-relaxed">
                                            For bespoke travel planning and specialized corporate accommodations.
                                        </p>
                                        <p className="font-mono text-sm font-semibold text-[#7D1838] dark:text-[#E25C80]">reservations@grandviewsuites.com</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>

                {/* ── Editorial Footer ── */}
                <footer className="border-t border-[#1D314D] bg-[#0F1C2E] text-[#F8F5EF]">
                    <div className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
                        <div className="grid gap-12 md:grid-cols-12">
                            {/* Brand Info */}
                            <div className="space-y-4 md:col-span-5">
                                <div className="flex items-center gap-3">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#C8A96B]/40 bg-[#7D1838] text-white">
                                        <span className="font-serif text-lg font-bold text-[#F8F5EF]">G</span>
                                    </div>
                                    <div>
                                        <span className="font-serif text-lg font-semibold tracking-[0.2em] text-white">
                                            GRANDVIEW
                                        </span>
                                        <p className="text-[9px] font-semibold tracking-[0.28em] text-[#C8A96B] uppercase">
                                            HOTEL &amp; SUITES
                                        </p>
                                    </div>
                                </div>
                                <p className="max-w-sm text-xs leading-relaxed text-[#E9E2D7]/75">
                                    An architectural haven of quiet indulgence, timeless suites, and attentive hospitality in the center of the metropolitan district.
                                </p>
                                <p className="text-xs text-[#C8A96B]">
                                    Check-in: 2:00 PM · Checkout: 12:00 PM
                                </p>
                            </div>

                            {/* Quick Navigation */}
                            <div className="space-y-3 md:col-span-3">
                                <p className="text-[11px] font-semibold tracking-[0.2em] text-[#C8A96B] uppercase">
                                    Navigation
                                </p>
                                <ul className="space-y-2 text-xs text-[#E9E2D7]/80">
                                    <li><a href="#rooms" className="hover:text-white transition-colors">Accommodations</a></li>
                                    <li><a href="#experiences" className="hover:text-white transition-colors">Experiences &amp; Dining</a></li>
                                    <li><a href="#amenities" className="hover:text-white transition-colors">Bespoke Amenities</a></li>
                                    <li><Link href={login()} className="hover:text-white transition-colors">Staff &amp; Guest Portal</Link></li>
                                </ul>
                            </div>

                            {/* Location & Contact */}
                            <div className="space-y-3 md:col-span-4">
                                <p className="text-[11px] font-semibold tracking-[0.2em] text-[#C8A96B] uppercase">
                                    Location
                                </p>
                                <p className="text-xs text-[#E9E2D7]/80 leading-relaxed">
                                    100 Grandview Boulevard, Financial District<br />
                                    Metro Manila, Philippines 1200
                                </p>
                                <p className="text-xs text-[#E9E2D7]/80 pt-1">
                                    Direct Inquiries: +63 (02) 8800-4726
                                </p>
                            </div>
                        </div>

                        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-[#1D314D] pt-8 text-xs text-[#E9E2D7]/60 sm:flex-row">
                            <p>© {new Date().getFullYear()} Grandview Hotel &amp; Suites. All rights reserved.</p>
                            <p className="tracking-wide text-[#C8A96B]">Direct Reservations &amp; Concierge Hospitality</p>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}