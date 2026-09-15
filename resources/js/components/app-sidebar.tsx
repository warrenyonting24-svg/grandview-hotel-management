import { Link, usePage } from '@inertiajs/react';
import {
    BedDouble,
    CalendarClock,
    ChartNoAxesCombined,
    CreditCard,
    LayoutGrid,
    Settings,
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
import { dashboard } from '@/routes';
import { index as guestsIndex } from '@/actions/App/Http/Controllers/GuestController';
import { index as paymentsIndex } from '@/actions/App/Http/Controllers/PaymentController';
import { index as reportsIndex } from '@/actions/App/Http/Controllers/ReportsController';
import { index as reservationsIndex } from '@/actions/App/Http/Controllers/ReservationController';
import { index as roomsIndex } from '@/actions/App/Http/Controllers/RoomController';
import { index as staffIndex } from '@/actions/App/Http/Controllers/StaffController';
import settings from '@/actions/Illuminate/Routing/RedirectController';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import type { NavGroup, NavItem, UserRole } from '@/types';

const navigationGroups: NavGroup[] = [
    {
        label: 'Overview',
        items: [
            {
                title: 'Dashboard',
                href: dashboard(),
                icon: LayoutGrid,
                roles: ['super_admin', 'admin', 'front_desk', 'customer'],
            },
        ],
    },
    {
        label: 'Operations',
        items: [
            {
                title: 'Rooms',
                href: roomsIndex(),
                icon: BedDouble,
                roles: ['super_admin', 'admin', 'front_desk', 'customer'],
            },
            {
                title: 'Book a Room',
                href: CustomerBookingController.create(),
                icon: BedDouble,
                roles: ['customer'],
            },
            {
                title: 'My Reservations',
                href: CustomerBookingController.reservations(),
                icon: CalendarClock,
                roles: ['customer'],
            },
            {
                title: 'Reservations',
                href: reservationsIndex(),
                icon: CalendarClock,
                roles: ['super_admin', 'admin', 'front_desk'],
            },
            {
                title: 'Guests',
                href: guestsIndex(),
                icon: Users,
                roles: ['super_admin', 'admin', 'front_desk'],
            },
        ],
    },
    {
        label: 'Finance',
        items: [
            {
                title: 'Payments',
                href: paymentsIndex(),
                icon: CreditCard,
                roles: ['super_admin', 'admin', 'front_desk'],
            },
            {
                title: 'Reports',
                href: reportsIndex(),
                icon: ChartNoAxesCombined,
                roles: ['super_admin', 'admin'],
            },
        ],
    },
    {
        label: 'Administration',
        items: [
            {
                title: 'Staff',
                href: staffIndex(),
                icon: UserRoundCog,
                roles: ['super_admin'],
            },
            {
                title: 'Settings',
                href: settings(),
                icon: Settings,
                roles: ['super_admin', 'admin', 'customer'],
            },
        ],
    },
];

export function getVisibleNavItems(
    items: NavItem[],
    role: UserRole,
): NavItem[] {
    return items.filter(
        (item) => item.roles === undefined || item.roles.includes(role),
    );
}

export function AppSidebar() {
    const { auth } = usePage().props;
    const visibleGroups = navigationGroups
        .map((group) => ({
            ...group,
            items: getVisibleNavItems(group.items, auth.user.role),
        }))
        .filter((group) => group.items.length > 0);

    return (
        <Sidebar collapsible="icon" variant="sidebar">
            <SidebarHeader className="border-sidebar-border/70 border-b px-4 py-5 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-2">
                <Link
                    href={dashboard()}
                    prefetch
                    className="focus-visible:ring-sidebar-ring flex items-center outline-none focus-visible:ring-1"
                >
                    <AppLogo />
                </Link>
            </SidebarHeader>

            <SidebarContent className="px-2 py-4">
                <NavMain groups={visibleGroups} />
            </SidebarContent>

            <SidebarFooter className="border-sidebar-border/70 border-t px-2 py-3">
                <NavUser />
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    );
}
