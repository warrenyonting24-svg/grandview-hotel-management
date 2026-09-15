import { Link } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profile',
        href: edit(),
        icon: null,
    },
    {
        title: 'Security',
        href: editSecurity(),
        icon: null,
    },
    {
        title: 'Appearance',
        href: editAppearance(),
        icon: null,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="mx-auto w-full max-w-[1280px] space-y-8 p-4 sm:p-6 lg:p-8">
            <Heading
                eyebrow="Account"
                title="Settings"
                description="Manage your profile, security, and account preferences for the hotel operations team."
            />

            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                <aside className="w-full lg:w-60">
                    <nav
                        className="flex gap-2 overflow-x-auto rounded-2xl border border-border bg-card/80 p-2 shadow-[0_12px_32px_rgba(15,28,46,0.06)] lg:flex-col lg:overflow-visible"
                        aria-label="Settings"
                    >
                        {sidebarNavItems.map((item, index) => (
                            <Button
                                key={`${toUrl(item.href)}-${index}`}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn(
                                    'justify-start rounded-xl border px-3 text-sm font-medium transition-all',
                                    {
                                        'border-brand-burgundy/20 bg-brand-burgundy text-white shadow-sm hover:bg-brand-burgundy hover:text-white':
                                            isCurrentOrParentUrl(item.href),
                                        'border-transparent text-muted-foreground hover:border-border hover:bg-brand-ivory-deep hover:text-foreground':
                                            !isCurrentOrParentUrl(item.href),
                                    },
                                )}
                            >
                                <Link href={item.href}>{item.title}</Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <Separator className="lg:hidden" />

                <div className="min-w-0 flex-1">
                    <section className="space-y-6">{children}</section>
                </div>
            </div>
        </div>
    );
}
