import { Link } from '@inertiajs/react';
import {
    BadgeCheck,
    Bell,
    Palette,
    ShieldCheck,
    User as UserIcon,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { show as showAccount } from '@/routes/account';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editNotifications } from '@/routes/notifications';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

type NavItem = {
    title: string;
    description: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
};

const settingsNavItems: NavItem[] = [
    {
        title: 'Profile',
        description: 'Photo & identity',
        href: editProfile.url(),
        icon: UserIcon,
    },
    {
        title: 'Security',
        description: 'Password & security',
        href: editSecurity.url(),
        icon: ShieldCheck,
    },
    {
        title: 'Appearance',
        description: 'Theme & display',
        href: editAppearance.url(),
        icon: Palette,
    },
    {
        title: 'Notifications',
        description: 'Operational alerts',
        href: editNotifications.url(),
        icon: Bell,
    },
    {
        title: 'Account Information',
        description: 'Role & permissions',
        href: showAccount.url(),
        icon: BadgeCheck,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="mx-auto w-full max-w-[1280px] space-y-6 p-4 sm:p-6 lg:p-8">
            <div className="border-b border-white/5 pb-4">
                <Heading
                    eyebrow="ACCOUNT"
                    title="Settings"
                    description="Manage your profile, security, and preferences for the hotel operations team."
                />
            </div>

            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                {/* Secondary Settings Navigation */}
                <aside className="w-full lg:w-64 shrink-0">
                    {/* Desktop Sidebar Navigation */}
                    <nav
                        className="hidden lg:flex flex-col gap-1.5 rounded-2xl border border-border/80 bg-card p-3 shadow-2xs"
                        aria-label="Settings navigation"
                    >
                        <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Account Workspace
                        </div>
                        {settingsNavItems.map((item, index) => {
                            const Icon = item.icon;
                            const isActive = isCurrentOrParentUrl(item.href);

                            return (
                                <Link
                                    key={`${toUrl(item.href)}-${index}`}
                                    href={item.href}
                                    className={cn(
                                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all group',
                                        isActive
                                            ? 'bg-brand-burgundy text-white shadow-2xs font-semibold'
                                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                    )}
                                >
                                    <Icon
                                        className={cn(
                                            'size-4 shrink-0 transition-colors',
                                            isActive
                                                ? 'text-[#C8A96B]'
                                                : 'text-muted-foreground group-hover:text-foreground',
                                        )}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate text-xs">{item.title}</div>
                                        <div
                                            className={cn(
                                                'truncate text-[10px]',
                                                isActive
                                                    ? 'text-white/80'
                                                    : 'text-muted-foreground/80',
                                            )}
                                        >
                                            {item.description}
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Mobile / Tablet Horizontal Scrollable Tabs */}
                    <nav
                        className="flex lg:hidden gap-1.5 overflow-x-auto rounded-xl border border-border/80 bg-card p-1.5 shadow-2xs no-scrollbar"
                        aria-label="Settings mobile navigation"
                    >
                        {settingsNavItems.map((item, index) => {
                            const Icon = item.icon;
                            const isActive = isCurrentOrParentUrl(item.href);

                            return (
                                <Link
                                    key={`mobile-${toUrl(item.href)}-${index}`}
                                    href={item.href}
                                    className={cn(
                                        'flex items-center gap-1.5 shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition-all whitespace-nowrap',
                                        isActive
                                            ? 'bg-brand-burgundy text-white shadow-2xs font-semibold'
                                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                    )}
                                >
                                    <Icon
                                        className={cn(
                                            'size-3.5',
                                            isActive ? 'text-[#C8A96B]' : 'text-muted-foreground',
                                        )}
                                    />
                                    <span>{item.title}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </aside>

                {/* Main Settings Content Area */}
                <main className="min-w-0 flex-1">
                    <div className="space-y-6">{children}</div>
                </main>
            </div>
        </div>
    );
}
