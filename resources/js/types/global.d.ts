import type { Auth } from '@/types/auth';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            sidebarOpen: boolean;
            bookingCounts?: {
                pending_reservations: number;
                pending_verifications: number;
            } | null;
            hotelSettings?: Record<string, string | null>;
            [key: string]: unknown;
        };
    }
}
