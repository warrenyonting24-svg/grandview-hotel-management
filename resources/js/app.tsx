import { createInertiaApp } from '@inertiajs/react';
import { GrandviewLoadingProvider } from '@/components/grandview-loading-provider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = 'Grandview Hotel & Suites';

void createInertiaApp({
    title: (title) => (title ? (title.includes(appName) ? title : `${title} - ${appName}`) : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
                return null;
            case name === 'error':
                return null;
            case name.startsWith('public/'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                <GrandviewLoadingProvider>
                    {app}
                    <Toaster />
                </GrandviewLoadingProvider>
            </TooltipProvider>
        );
    },
    progress: {
        color: '#7D1838',
        delay: 0,
        showSpinner: false,
    },
});

// This will set light / dark mode on load...
initializeTheme();

// Gracefully dismiss initial HTML boot screen as soon as React hydrates
if (typeof document !== 'undefined') {
    const bootEl = document.getElementById('grandview-boot-screen');
    if (bootEl) {
        bootEl.style.opacity = '0';
        setTimeout(() => bootEl.remove(), 250);
    }
}
