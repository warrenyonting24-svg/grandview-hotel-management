import { Link, usePage } from '@inertiajs/react';
import {
    BedDouble,
    CalendarClock,
    CalendarRange,
    ChartNoAxesCombined,
    CreditCard,
    LayoutGrid,
    Layers,
    Settings,
    ShieldCheck,
    Sliders,
    UserRoundCog,
    Users,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarRail,
} from '@/components/ui/sidebar';
import type { NavGroup, NavItem, UserRole } from '@/types';

const getNavigationGroups = (
    bookingCounts?: { pending_reservations: number; pending_verifications: number } | null,
): NavGroup[] => {
    const pendingResBadge =
        bookingCounts && bookingCounts.pending_reservations > 0
            ? `${bookingCounts.pending_reservations}`
            : undefined;
    const pendingPayBadge =
        bookingCounts && bookingCounts.pending_verifications > 0
            ? `${bookingCounts.pending_verifications}`
            : undefined;

    return [
        {
            label: 'Overview',
            items: [
                {
                    title: 'Dashboard',
                    href: '/dashboard',
                    icon: LayoutGrid,
                    roles: ['administrator', 'reservation_staff'],
                },
                {
                    title: 'My Account',
                    href: '/account',
                    icon: LayoutGrid,
                    roles: ['customer'],
                },
            ],
        },
        {
            label: 'Reservations & Rooms',
            items: [
                {
                    title: 'Book a Room',
                    href: '/book',
                    icon: BedDouble,
                    roles: ['customer'],
                },
                {
                    title: 'My Reservations',
                    href: '/account/reservations',
                    icon: CalendarClock,
                    roles: ['customer'],
                },
                {
                    title: 'Reservations',
                    href: '/reservations',
                    icon: CalendarClock,
                    roles: ['administrator', 'reservation_staff'],
                    badge: pendingResBadge,
                },
                {
                    title: 'Availability Calendar',
                    href: '/admin/availability',
                    icon: CalendarRange,
                    roles: ['administrator', 'reservation_staff'],
                },
                {
                    title: 'Rooms',
                    href: '/admin/rooms',
                    icon: BedDouble,
                    roles: ['administrator', 'reservation_staff'],
                },
                {
                    title: 'Room Types',
                    href: '/admin/room-types',
                    icon: Layers,
                    roles: ['administrator', 'reservation_staff'],
                },
                {
                    title: 'Customers',
                    href: '/guests',
                    icon: Users,
                    roles: ['administrator', 'reservation_staff'],
                },
            ],
        },
        {
            label: 'Payments & Reports',
            items: [
                {
                    title: 'Payments',
                    href: '/payments',
                    icon: CreditCard,
                    roles: ['administrator', 'reservation_staff'],
                },
                {
                    title: 'Payment Verifications',
                    href: '/payment-verifications',
                    icon: ShieldCheck,
                    roles: ['administrator', 'reservation_staff'],
                    badge: pendingPayBadge,
                },
                {
                    title: 'Reports',
                    href: '/reports',
                    icon: ChartNoAxesCombined,
                    roles: ['administrator', 'reservation_staff'],
                },
            ],
        },
        {
            label: 'Administration',
            items: [
                {
                    title: 'Activity Logs',
                    href: '/audit-logs',
                    icon: ShieldCheck,
                    roles: ['administrator'],
                },
                {
                    title: 'Staff',
                    href: '/staff',
                    icon: UserRoundCog,
                    roles: ['administrator'],
                },
                {
                    title: 'Permissions',
                    href: '/roles',
                    icon: ShieldCheck,
                    roles: ['administrator'],
                },
                {
                    title: 'System Settings',
                    href: '/admin/settings',
                    icon: Sliders,
                    roles: ['administrator'],
                },
                {
                    title: 'Account Settings',
                    href: '/settings/profile',
                    icon: Settings,
                    roles: ['administrator', 'reservation_staff', 'customer'],
                },
            ],
        },
    ];
};

export function getVisibleNavItems(items: NavItem[], role: UserRole): NavItem[] {
    return items.filter(
        (item) => item.roles === undefined || item.roles.includes(role),
    );
}

export function AppSidebar() {
    const { auth, bookingCounts } = usePage().props;
    const navigationGroups = getNavigationGroups(bookingCounts);
    const visibleGroups = navigationGroups
        .map((group) => ({
            ...group,
            items: getVisibleNavItems(group.items, auth.user.role),
        }))
        .filter((group) => group.items.length > 0);

    const homeHref = auth.user.role === 'customer' ? '/account' : '/dashboard';

    return (
        <Sidebar collapsible="icon" variant="sidebar" className="print:hidden">
            <SidebarHeader className="border-b border-sidebar-border/70 px-4 py-4.5 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-2">
                <Link
                    href={homeHref}
                    prefetch
                    className="flex items-center outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring"
                >
                    <AppLogo textClassName="text-sidebar-foreground" />
                </Link>
            </SidebarHeader>

            <SidebarContent className="sidebar-nav-scroll px-2.5 py-4">
                <NavMain groups={visibleGroups} />
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border/70 px-2.5 py-3">
                <NavUser />
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    );
}
