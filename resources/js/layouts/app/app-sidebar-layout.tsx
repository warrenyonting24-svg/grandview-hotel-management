import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { CustomerHeader } from '@/components/customer-header';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const page = usePage();
    const isCustomer = page.props.auth?.user?.role === 'customer';

    if (isCustomer) {
        return (
            <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
                <div className="print:hidden">
                    <CustomerHeader breadcrumbs={breadcrumbs} />
                </div>
                <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
                    <div className="mx-auto max-w-7xl">{children}</div>
                </main>
            </div>
        );
    }

    return (
        <AppShell variant="sidebar">
            <div className="print:hidden">
                <AppSidebar />
            </div>
            <AppContent variant="sidebar" className="min-w-0 overflow-x-clip print:m-0 print:w-full print:overflow-visible print:p-0">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {children}
            </AppContent>
        </AppShell>
    );
}
