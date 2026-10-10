import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

const authBackgroundImage =
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1600&q=85';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="grid min-h-screen grid-cols-1 bg-background text-foreground antialiased lg:grid-cols-12">
            {/* ── Left / Visual Side (Desktop only) ── */}
            <div className="relative hidden h-full flex-col justify-between overflow-hidden border-r border-border bg-brand-navy p-10 text-white lg:col-span-5 lg:flex xl:col-span-6 xl:p-14">
                {/* Background Image with Warm Editorial Overlay */}
                <div className="absolute inset-0">
                    <img
                        src={authBackgroundImage}
                        alt="Grandview Hotel & Suites interior"
                        className="h-full w-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F1C2E]/92 via-[#0F1C2E]/55 to-[#0F1C2E]/70" />
                </div>

                {/* Brand Header */}
                <div className="relative z-10">
                    <Link
                        href={home()}
                        className="group inline-flex flex-col transition-opacity hover:opacity-90"
                        aria-label="Grandview Hotel & Suites Home"
                    >
                        <span className="font-serif text-2xl font-semibold tracking-[0.14em] text-white">
                            GRANDVIEW
                        </span>
                        <span className="text-[10px] font-medium tracking-[0.28em] text-[#C8A96B] uppercase">
                            HOTEL &amp; SUITES
                        </span>
                    </Link>
                </div>

                {/* Hospitality Editorial Badge (Matches Homepage Hero Treatment) */}
                <div className="relative z-10">
                    <div className="max-w-md rounded-2xl border border-white/20 bg-background/95 p-6 text-foreground shadow-sm backdrop-blur-sm dark:bg-card/95">
                        <p className="text-[10px] font-semibold tracking-[0.24em] text-brand-burgundy dark:text-brand-gold-text uppercase">
                            A Calm Boutique Sanctuary
                        </p>
                        <blockquote className="mt-2 font-serif text-xl font-normal leading-snug text-foreground">
                            &ldquo;Quiet elegance, unhurried comfort. Thoughtful spaces curated for your stay.&rdquo;
                        </blockquote>
                        <p className="mt-3 text-xs tracking-wider text-muted-foreground uppercase">
                            Grandview Boulevard · Central District
                        </p>
                    </div>
                </div>
            </div>

            {/* ── Right / Form Side (Responsive) ── */}
            <div className="relative flex flex-col justify-between p-6 sm:p-10 lg:col-span-7 lg:p-12 xl:col-span-6 xl:p-16">
                {/* Top Bar on Right Side */}
                <div className="flex items-center justify-between">
                    {/* Mobile Logo Wordmark */}
                    <Link
                        href={home()}
                        className="flex flex-col lg:hidden"
                        aria-label="Grandview Hotel & Suites Home"
                    >
                        <span className="font-serif text-xl font-semibold tracking-[0.14em] text-foreground">
                            GRANDVIEW
                        </span>
                        <span className="text-[9px] font-medium tracking-[0.28em] text-brand-burgundy dark:text-brand-gold-text uppercase">
                            HOTEL &amp; SUITES
                        </span>
                    </Link>

                    {/* Actions: Theme Toggle & Back to Website Link */}
                    <div className="ml-auto flex items-center gap-3">
                        <ThemeToggle variant="ghost" />
                        <Link
                            href={home()}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-burgundy dark:hover:text-brand-gold-text"
                        >
                            <ArrowLeft className="size-3.5" />
                            Back to website
                        </Link>
                    </div>
                </div>

                {/* Form Wrapper */}
                <div className="mx-auto my-auto w-full max-w-sm py-8 sm:max-w-md">
                    <div className="mb-8 space-y-2 text-left">
                        <div className="text-[11px] font-semibold tracking-[0.24em] text-brand-burgundy dark:text-brand-gold-text uppercase">
                            Grandview Hotel &amp; Suites
                        </div>
                        <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
                            {title}
                        </h1>
                        {description && (
                            <p className="text-sm leading-relaxed text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>

                    {children}
                </div>

                {/* Subtle Bottom Note */}
                <div className="text-center text-[11px] text-muted-foreground/60 lg:text-left">
                    Guest services: +63 (02) 8800-4726
                </div>
            </div>
        </div>
    );
}
