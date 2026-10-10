import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Clock,
    Compass,
    Gauge,
    Home,
    LogIn,
    Moon,
    RefreshCw,
    ShieldAlert,
    Sun,
    Wrench,
} from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import type { Auth } from '@/types';

interface ErrorProps {
    status: number;
    title?: string;
    description?: string;
}

interface ErrorConfig {
    badge: string;
    title: string;
    description: string;
    icon: typeof ShieldAlert;
    primaryAction: {
        label: string;
        href?: string;
        action?: 'refresh' | 'back';
    };
    secondaryAction?: {
        label: string;
        href?: string;
        action?: 'refresh' | 'back';
    };
}

const ERROR_CONFIGS: Record<number, ErrorConfig> = {
    403: {
        badge: 'Access Restricted',
        title: 'Restricted Departmental Area',
        description:
            'Your account does not possess the permissions or clearance required to view this hotel department or operational record. If you require access, please contact your front desk supervisor or system administrator.',
        icon: ShieldAlert,
        primaryAction: {
            label: 'Return to Dashboard',
            href: '/dashboard',
        },
        secondaryAction: {
            label: 'Go Back',
            action: 'back',
        },
    },
    404: {
        badge: 'Record Not Located',
        title: 'Page or Folio Not Found',
        description:
            'The room listing, guest reservation folio, or hotel page you requested could not be located in our management database. It may have been archived, transferred, or the link may be invalid.',
        icon: Compass,
        primaryAction: {
            label: 'Return to Dashboard',
            href: '/dashboard',
        },
        secondaryAction: {
            label: 'Explore Available Rooms',
            href: '/rooms',
        },
    },
    419: {
        badge: 'Session Timeout',
        title: 'Security Session Expired',
        description:
            'Your active Grandview session has timed out due to a period of inactivity to safeguard guest folios and financial transactions. Please refresh or re-authenticate to resume.',
        icon: Clock,
        primaryAction: {
            label: 'Refresh & Reconnect',
            action: 'refresh',
        },
        secondaryAction: {
            label: 'Sign In Again',
            href: '/login',
        },
    },
    429: {
        badge: 'Rate Limit Reached',
        title: 'Request Limit Exceeded',
        description:
            'Multiple rapid interactions were received from your workstation. For system security and database integrity, requests have been temporarily paused. Please pause briefly before retrying.',
        icon: Gauge,
        primaryAction: {
            label: 'Retry Connection',
            action: 'refresh',
        },
        secondaryAction: {
            label: 'Return to Safety',
            href: '/dashboard',
        },
    },
    500: {
        badge: 'Hospitality System Notice',
        title: 'Internal System Exception',
        description:
            'An unexpected condition occurred within the Grandview management system. Our technical team has been notified automatically. No guest data or transactions have been compromised.',
        icon: AlertTriangle,
        primaryAction: {
            label: 'Reload Page',
            action: 'refresh',
        },
        secondaryAction: {
            label: 'Return to Dashboard',
            href: '/dashboard',
        },
    },
    503: {
        badge: 'Service Maintenance',
        title: 'Scheduled System Maintenance',
        description:
            'Grandview Hotel & Suites management services are currently undergoing scheduled maintenance or daily ledger synchronization. Guest services will resume shortly.',
        icon: Wrench,
        primaryAction: {
            label: 'Check Again',
            action: 'refresh',
        },
        secondaryAction: {
            label: 'Return to Home',
            href: '/',
        },
    },
};

export default function ErrorPage({ status, title, description }: ErrorProps) {
    const { auth } = usePage<{ auth?: Auth }>().props;
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';

    const config: ErrorConfig = ERROR_CONFIGS[status] ?? {
        badge: 'System Notice',
        title: title || `Error ${status}`,
        description:
            description ||
            'An unexpected response was encountered. Please return to the hotel dashboard or contact support.',
        icon: AlertTriangle,
        primaryAction: {
            label: 'Return to Dashboard',
            href: '/dashboard',
        },
        secondaryAction: {
            label: 'Go Back',
            action: 'back',
        },
    };

    const Icon = config.icon;
    const resolvedTitle = title || config.title;
    const resolvedDescription = description || config.description;

    const handleAction = (action?: 'refresh' | 'back') => {
        if (action === 'refresh') {
            window.location.reload();
            return;
        }
        if (action === 'back') {
            if (window.history.length > 1) {
                window.history.back();
            } else {
                window.location.href = auth?.user ? '/dashboard' : '/';
            }
        }
    };

    return (
        <div className="min-h-screen bg-[#F8F5EF] text-[#0F1C2E] dark:bg-[#0A1422] dark:text-[#F8F5EF] flex flex-col justify-between selection:bg-[#7D1838] selection:text-white transition-colors duration-200">
            <Head title={`${status} — ${resolvedTitle} | Grandview Hotel & Suites`} />

            {/* ── Top Navigation Bar ── */}
            <header className="border-b border-[#C8A96B]/25 bg-white/70 backdrop-blur-md px-6 py-4 dark:border-[#1E334F] dark:bg-[#0A1422]/80">
                <div className="mx-auto flex max-w-6xl items-center justify-between">
                    <Link
                        href={auth?.user ? '/dashboard' : '/'}
                        className="group flex items-center gap-3 transition-opacity hover:opacity-90"
                    >
                        <div className="flex size-10 items-center justify-center rounded-xl border border-[#C8A96B]/40 bg-[#7D1838] shadow-xs">
                            <AppLogoIcon className="font-serif text-xl font-medium text-[#F8F5EF]" />
                        </div>
                        <div className="flex flex-col leading-none">
                            <span className="font-serif text-base font-semibold tracking-[0.2em] text-[#0F1C2E] dark:text-[#F8F5EF]">
                                GRANDVIEW
                            </span>
                            <span className="font-sans text-[8.5px] font-semibold tracking-[0.28em] text-[#C8A96B] uppercase mt-1">
                                HOTEL &amp; SUITES
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-3">
                        {auth?.user ? (
                            <Link
                                href="/dashboard"
                                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs hover:bg-muted"
                            >
                                <Home className="size-3.5 text-[#C8A96B]" />
                                Dashboard
                            </Link>
                        ) : (
                            <Link
                                href="/login"
                                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#C8A96B]/40 bg-[#7D1838]/10 px-3 py-1.5 text-xs font-medium text-[#7D1838] hover:bg-[#7D1838]/20 dark:border-[#C8A96B]/40 dark:bg-[#7D1838]/30 dark:text-[#F8F5EF]"
                            >
                                <LogIn className="size-3.5 text-[#C8A96B]" />
                                Sign In
                            </Link>
                        )}

                        <button
                            type="button"
                            onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
                            className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-2xs hover:bg-muted cursor-pointer"
                            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        >
                            {isDark ? <Sun className="size-4 text-[#C8A96B]" /> : <Moon className="size-4 text-muted-foreground" />}
                        </button>
                    </div>
                </div>
            </header>

            {/* ── Main Error Showcase ── */}
            <main className="my-auto flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
                <div className="w-full max-w-xl rounded-2xl border border-[#C8A96B]/30 bg-white/90 p-8 text-center shadow-lg backdrop-blur-md sm:p-10 dark:border-[#1E334F] dark:bg-[#0F1C2E]/90">
                    {/* Status Badge & Icon */}
                    <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-2xl border border-[#C8A96B]/40 bg-[#7D1838] text-[#F8F5EF] shadow-md dark:border-[#C8A96B]/40 dark:bg-[#7D1838]">
                        <Icon className="size-8 text-[#F8F5EF]" aria-hidden="true" />
                    </div>

                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A96B]/40 bg-[#C8A96B]/10 px-3.5 py-1 text-[11px] font-semibold tracking-wider text-[#8C6D27] uppercase dark:border-[#C8A96B]/30 dark:bg-[#C8A96B]/20 dark:text-[#C8A96B] mb-4">
                        <span>HTTP {status}</span>
                        <span>•</span>
                        <span>{config.badge}</span>
                    </div>

                    {/* Error Title */}
                    <h1 className="font-serif text-2xl font-semibold tracking-tight text-[#0F1C2E] sm:text-3xl dark:text-[#F8F5EF]">
                        {resolvedTitle}
                    </h1>

                    {/* Gold separator accent */}
                    <div className="mx-auto my-4 h-[2px] w-12 rounded-full bg-[#C8A96B]" />

                    {/* Description */}
                    <p className="mx-auto max-w-md text-sm leading-relaxed text-[#606873] dark:text-[#9BA3AF]">
                        {resolvedDescription}
                    </p>

                    {/* Action Buttons */}
                    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                        {config.primaryAction.action ? (
                            <Button
                                variant="default"
                                size="lg"
                                onClick={() => handleAction(config.primaryAction.action)}
                                className="bg-[#7D1838] text-white hover:bg-[#63122B] shadow-xs cursor-pointer font-medium"
                            >
                                <RefreshCw className="size-4 mr-1.5" />
                                {config.primaryAction.label}
                            </Button>
                        ) : (
                            <Button
                                variant="default"
                                size="lg"
                                asChild
                                className="bg-[#7D1838] text-white hover:bg-[#63122B] shadow-xs font-medium"
                            >
                                <Link href={config.primaryAction.href || (auth?.user ? '/dashboard' : '/')}>
                                    <Home className="size-4 mr-1.5" />
                                    {config.primaryAction.label}
                                </Link>
                            </Button>
                        )}

                        {(() => {
                            const secondary = config.secondaryAction;
                            if (!secondary) return null;

                            return secondary.action ? (
                                <Button
                                    variant="outline"
                                    size="lg"
                                    onClick={() => handleAction(secondary.action)}
                                    className="border-[#C8A96B]/40 bg-card text-foreground hover:border-[#C8A96B] hover:bg-[#C8A96B]/10 cursor-pointer"
                                >
                                    <ArrowLeft className="size-4 mr-1.5" />
                                    {secondary.label}
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    size="lg"
                                    asChild
                                    className="border-[#C8A96B]/40 bg-card text-foreground hover:border-[#C8A96B] hover:bg-[#C8A96B]/10"
                                >
                                    <Link href={secondary.href || '/'}>
                                        {secondary.label}
                                    </Link>
                                </Button>
                            );
                        })()}
                    </div>

                    {/* Concierge Help Info */}
                    <div className="mt-8 border-t border-border pt-6 text-xs text-muted-foreground">
                        <p>
                            Front Desk &amp; Concierge Assistance: <span className="font-medium text-foreground">+63 (2) 8123-4567</span>
                        </p>
                    </div>
                </div>
            </main>

            {/* ── Footer ── */}
            <footer className="border-t border-[#C8A96B]/20 py-4 text-center text-xs text-muted-foreground">
                <p>Grandview Hotel &amp; Suites • 100 Grand Boulevard, Bonifacio Global City, Metro Manila</p>
            </footer>
        </div>
    );
}
