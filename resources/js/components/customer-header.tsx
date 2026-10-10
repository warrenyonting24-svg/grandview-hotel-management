import { Link, usePage } from '@inertiajs/react';
import {
    BedDouble,
    CalendarClock,
    LayoutGrid,
    LogOut,
    Menu,
    Shield,
    Sparkles,
    User,
} from 'lucide-react';
import { useState } from 'react';
import AppLogo from '@/components/app-logo';
import AppLogoIcon from '@/components/app-logo-icon';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { CustomerThreeDotMenu } from '@/components/customer-three-dot-menu';
import { ThemeToggle } from '@/components/theme-toggle';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { UserMenuContent } from '@/components/user-menu-content';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem } from '@/types';

type Props = {
    breadcrumbs?: BreadcrumbItem[];
};

interface CustomerNavItem {
    title: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
}

const customerNavItems: CustomerNavItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
        icon: LayoutGrid,
    },
    {
        title: 'Rooms & Suites',
        href: '/rooms',
        icon: BedDouble,
    },
    {
        title: 'Book a Room',
        href: '/booking',
        icon: Sparkles,
    },
    {
        title: 'My Reservations',
        href: '/my-reservations',
        icon: CalendarClock,
    },
];

export function CustomerHeader({ breadcrumbs = [] }: Props) {
    const page = usePage();
    const { auth } = page.props;
    const getInitials = useInitials();
    const { isCurrentUrl, whenCurrentUrl } = useCurrentUrl();
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                {/* Brand & Mobile Hamburger */}
                <div className="flex items-center gap-3">
                    <div className="md:hidden">
                        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                            <SheetTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-9 rounded-lg border border-border text-foreground hover:bg-muted"
                                    aria-label="Toggle navigation menu"
                                >
                                    <Menu className="h-5 w-5" />
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="w-72 bg-card p-0 border-border">
                                <SheetHeader className="border-b border-border p-5">
                                    <SheetTitle className="text-left font-serif text-lg font-bold text-[#8C6D27] dark:text-[#D8B56D]">
                                        Grandview Hotel & Suites
                                    </SheetTitle>
                                    <p className="text-xs text-muted-foreground">Guest Services Portal</p>
                                </SheetHeader>
                                <div className="flex flex-col gap-1 p-4">
                                    {customerNavItems.map((item) => {
                                        const Icon = item.icon;
                                        const active = isCurrentUrl(item.href);
                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                onClick={() => setMobileOpen(false)}
                                                className={cn(
                                                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                                                    active
                                                        ? 'bg-brand-burgundy text-white font-semibold'
                                                        : 'text-foreground hover:bg-muted'
                                                )}
                                            >
                                                <Icon className="h-4 w-4" />
                                                <span>{item.title}</span>
                                            </Link>
                                        );
                                    })}

                                    <div className="my-2 border-t border-border" />

                                    <Link
                                        href="/settings/profile"
                                        onClick={() => setMobileOpen(false)}
                                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                                    >
                                        <User className="h-4 w-4 text-muted-foreground" />
                                        <span>My Profile</span>
                                    </Link>

                                    <Link
                                        href="/settings/security"
                                        onClick={() => setMobileOpen(false)}
                                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                                    >
                                        <Shield className="h-4 w-4 text-muted-foreground" />
                                        <span>Security Settings</span>
                                    </Link>
                                </div>
                            </SheetContent>
                        </Sheet>
                    </div>

                    <Link href="/dashboard" className="flex items-center gap-2">
                        <AppLogo />
                    </Link>

                    {/* Customer Portal Badge */}
                    <span className="hidden rounded-full border border-[#C8A96B]/40 bg-[#C8A96B]/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#8C6D27] dark:text-[#E2C78E] sm:inline-block">
                        Guest Portal
                    </span>
                </div>

                {/* Primary Desktop Navigation Bar */}
                <nav className="hidden items-center gap-1 md:flex" aria-label="Customer Primary Navigation">
                    {customerNavItems.map((item) => {
                        const Icon = item.icon;
                        const active = isCurrentUrl(item.href);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    'relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                                    active
                                        ? 'bg-brand-burgundy text-white font-semibold shadow-xs'
                                        : 'text-foreground hover:bg-muted'
                                )}
                            >
                                <Icon className={cn('h-4 w-4', active ? 'text-white' : 'text-muted-foreground')} />
                                <span>{item.title}</span>
                            </Link>
                        );
                    })}
                </nav>

                {/* Right Side Tools: Three-Dot Overflow, Theme Toggle, User Avatar */}
                <div className="flex items-center gap-2 sm:gap-3">
                    {/* Three-Dot Overflow Menu for Customer Contextual Actions */}
                    <CustomerThreeDotMenu />

                    <ThemeToggle />

                    {/* User Profile Dropdown */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                className="relative size-9 rounded-full p-0.5 hover:ring-2 hover:ring-[#C8A96B]"
                                aria-label="User account menu"
                            >
                                <Avatar className="size-8 overflow-hidden rounded-full border border-border">
                                    <AvatarImage
                                        src={auth.user?.avatar}
                                        alt={auth.user?.name}
                                    />
                                    <AvatarFallback className="bg-brand-burgundy text-xs font-semibold text-white">
                                        {getInitials(auth.user?.name ?? '')}
                                    </AvatarFallback>
                                </Avatar>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-60 p-1.5 shadow-lg" align="end">
                            {auth.user && <UserMenuContent user={auth.user} />}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            {/* Breadcrumb sub-bar if deeper than 1 level */}
            {breadcrumbs.length > 1 && (
                <div className="border-t border-border bg-muted/40 px-4 py-2 sm:px-6 lg:px-8">
                    <div className="mx-auto max-w-7xl">
                        <Breadcrumbs breadcrumbs={breadcrumbs} />
                    </div>
                </div>
            )}
        </header>
    );
}
