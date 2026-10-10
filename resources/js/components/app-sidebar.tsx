import { Link, usePage } from '@inertiajs/react';
import {
    BedDouble,
    CalendarClock,
    ChartNoAxesCombined,
    ConciergeBell,
    CreditCard,
    LayoutGrid,
    LogIn,
    Moon,
    Settings,
    ShieldCheck,
    Sparkles,
    UserRoundCog,
    Users,
    Wallet,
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
import { index as checkInOutIndex } from '@/actions/App/Http/Controllers/CheckInOutController';
import { index as frontDeskIndex } from '@/actions/App/Http/Controllers/FrontDeskController';
import { index as guestsIndex } from '@/actions/App/Http/Controllers/GuestController';
import { index as housekeepingIndex } from '@/actions/App/Http/Controllers/HousekeepingController';
import { index as nightAuditIndex } from '@/actions/App/Http/Controllers/NightAuditController';
import { index as paymentsIndex } from '@/actions/App/Http/Controllers/PaymentController';
import { index as reportsIndex } from '@/actions/App/Http/Controllers/ReportsController';
import { index as reservationsIndex } from '@/actions/App/Http/Controllers/ReservationController';
import { index as roomsIndex } from '@/actions/App/Http/Controllers/RoomController';
import { index as staffIndex } from '@/actions/App/Http/Controllers/StaffController';
import { edit as editProfile } from '@/routes/profile';
import CustomerBookingController from '@/actions/App/Http/Controllers/CustomerBookingController';
import type { NavGroup, NavItem, UserRole } from '@/types';

const getNavigationGroups = (
    frontDeskCounts?: { arrivals: number; departures: number; cleaning?: number } | null,
): NavGroup[] => {
    let checkInBadge: string | undefined;
    let housekeepingBadge: string | undefined;
    if (frontDeskCounts) {
        const { arrivals, departures, cleaning } = frontDeskCounts;
        if (arrivals > 0 && departures > 0) {
            checkInBadge = `${arrivals} in · ${departures} out`;
        } else if (arrivals > 0) {
            checkInBadge = `${arrivals} arr`;
        } else if (departures > 0) {
            checkInBadge = `${departures} dep`;
        }

        if (typeof cleaning === 'number' && cleaning > 0) {
            housekeepingBadge = `${cleaning}`;
        }
    }

    return [
        {
            label: 'Overview',
            items: [
                {
                    title: 'Dashboard',
                    href: dashboard(),
                    icon: LayoutGrid,
                    roles: [
                        'super_admin',
                        'admin',
                        'manager',
                        'front_desk',
                        'housekeeping',
                        'finance',
                        'customer',
                    ],
                },
            ],
        },
        {
            label: 'Operations',
            items: [
                {
                    title: 'Front Desk & Rack',
                    href: frontDeskIndex(),
                    icon: ConciergeBell,
                    roles: ['super_admin', 'admin', 'manager', 'front_desk'],
                },
                {
                    title: 'Check-in / Out',
                    href: checkInOutIndex(),
                    icon: LogIn,
                    roles: ['super_admin', 'admin', 'manager', 'front_desk'],
                    badge: checkInBadge,
                },
                {
                    title: 'Housekeeping',
                    href: housekeepingIndex(),
                    icon: Sparkles,
                    roles: ['super_admin', 'admin', 'manager', 'housekeeping'],
                    badge: housekeepingBadge,
                },
                {
                    title: 'Rooms',
                    href: roomsIndex(),
                    icon: BedDouble,
                    roles: [
                        'super_admin',
                        'admin',
                        'manager',
                        'front_desk',
                        'housekeeping',
                    ],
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
                    roles: [
                        'super_admin',
                        'admin',
                        'manager',
                        'front_desk',
                        'finance',
                    ],
                },
                {
                    title: 'Guests',
                    href: guestsIndex(),
                    icon: Users,
                    roles: [
                        'super_admin',
                        'admin',
                        'manager',
                        'front_desk',
                        'finance',
                    ],
                },
            ],
        },
        {
            label: 'Finance',
            items: [
                {
                    title: 'Payments Ledger',
                    href: paymentsIndex(),
                    icon: CreditCard,
                    roles: [
                        'super_admin',
                        'admin',
                        'manager',
                        'front_desk',
                        'finance',
                    ],
                },
                {
                    title: 'Payment Verifications',
                    href: '/payment-verifications',
                    icon: ShieldCheck,
                    roles: [
                        'super_admin',
                        'admin',
                        'manager',
                        'front_desk',
                        'finance',
                    ],
                },
                {
                    title: 'Cash Reconciliation',
                    href: '/finance/reconciliations',
                    icon: Wallet,
                    roles: ['super_admin', 'admin', 'manager', 'finance'],
                },
                {
                    title: 'Reports',
                    href: reportsIndex(),
                    icon: ChartNoAxesCombined,
                    roles: ['super_admin', 'admin', 'manager', 'finance'],
                },
                {
                    title: 'Night Audit',
                    href: nightAuditIndex(),
                    icon: Moon,
                    roles: ['super_admin', 'admin', 'manager'],
                },
            ],
        },
        {
            label: 'Administration',
            items: [
                {
                    title: 'Audit Logs',
                    href: '/audit-logs',
                    icon: ShieldCheck,
                    roles: ['super_admin', 'admin', 'manager', 'finance'],
                },
                {
                    title: 'Staff',
                    href: staffIndex(),
                    icon: UserRoundCog,
                    roles: ['super_admin', 'manager'],
                },
                {
                    title: 'Roles & Permissions',
                    href: '/roles',
                    icon: ShieldCheck,
                    roles: ['super_admin', 'manager'],
                },
                {
                    title: 'Settings',
                    href: editProfile(),
                    icon: Settings,
                    roles: [
                        'super_admin',
                        'admin',
                        'manager',
                        'front_desk',
                        'housekeeping',
                        'finance',
                        'customer',
                    ],
                },
            ],
        },
    ];
};

export function getVisibleNavItems(
    items: NavItem[],
    role: UserRole,
): NavItem[] {
    return items.filter(
        (item) => item.roles === undefined || item.roles.includes(role),
    );
}

export function AppSidebar() {
    const { auth, frontDeskCounts } = usePage().props;
    const navigationGroups = getNavigationGroups(frontDeskCounts);
    const visibleGroups = navigationGroups
        .map((group) => ({
            ...group,
            items: getVisibleNavItems(group.items, auth.user.role),
        }))
        .filter((group) => group.items.length > 0);

    return (
        <Sidebar collapsible="icon" variant="sidebar">
            <SidebarHeader className="border-b border-sidebar-border/70 px-4 py-4.5 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-2">
                <Link
                    href={dashboard()}
                    prefetch
                    className="flex items-center outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring"
                >
                    <AppLogo textClassName="text-sidebar-foreground" />
                </Link>
            </SidebarHeader>

            <SidebarContent className="px-2.5 py-4">
                <NavMain groups={visibleGroups} />
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border/70 px-2.5 py-3">
                <NavUser />
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    );
}
