import { router } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { FlashToast } from '@/types/ui';

interface FlashProps {
    toast?: FlashToast | null;
    success?: string | null;
    error?: string | null;
    warning?: string | null;
    info?: string | null;
}

export function useFlashToast(): void {
    const lastShownRef = useRef<string | null>(null);

    const handleFlash = (flash?: FlashProps | null) => {
        if (!flash) return;

        const currentMsg = flash.toast?.message || flash.success || flash.error || flash.warning || flash.info;
        if (!currentMsg || lastShownRef.current === currentMsg) return;

        lastShownRef.current = currentMsg;

        if (flash.toast) {
            toast[flash.toast.type](flash.toast.message);
        } else if (flash.success) {
            toast.success(flash.success);
        } else if (flash.error) {
            toast.error(flash.error);
        } else if (flash.warning) {
            toast.warning(flash.warning);
        } else if (flash.info) {
            toast.info(flash.info);
        }
    };

    useEffect(() => {
        // Check initial page flash on mount
        const initialFlash = (router as unknown as { page?: { props?: { flash?: FlashProps } } }).page?.props?.flash;
        if (initialFlash) {
            handleFlash(initialFlash);
        }

        // Listen for navigation success where props may include flash
        const unregisterSuccess = router.on('success', (event) => {
            const pageProps = event.detail.page.props as { flash?: FlashProps } | undefined;
            if (pageProps?.flash) {
                handleFlash(pageProps.flash);
            }
        });

        // Listen for custom flash events
        const unregisterFlash = router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const data = flash?.toast as FlashToast | undefined;

            if (!data) {
                return;
            }

            toast[data.type](data.message);
        });

        return () => {
            unregisterSuccess();
            unregisterFlash();
        };
    }, []);
}
