import { router } from '@inertiajs/react';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { GrandviewLoader } from '@/components/ui/grandview-loader';

interface LoadingContextType {
    isLoading: boolean;
    showLoader: (customMessage?: string, customSubtext?: string) => void;
    hideLoader: () => void;
    setMessage: (message: string) => void;
    setProgress: (progress?: number) => void;
}

const LoadingContext = createContext<LoadingContextType>({
    isLoading: false,
    showLoader: () => {},
    hideLoader: () => {},
    setMessage: () => {},
    setProgress: () => {},
});

export function useGrandviewLoading() {
    return useContext(LoadingContext);
}

function resolveNavigationMessage(url: string, method = 'get'): string {
    const cleanUrl = url.toLowerCase();

    // Authentication actions
    if (cleanUrl.includes('/login') || cleanUrl.includes('/two-factor-challenge')) {
        return 'Verifying credentials with Grandview...';
    }
    if (cleanUrl.includes('/register')) {
        return 'Creating guest profile...';
    }
    if (cleanUrl.includes('/forgot-password') || cleanUrl.includes('/reset-password')) {
        return 'Securing account recovery...';
    }

    // High-impact hotel management destinations
    if (cleanUrl.includes('/night-audit')) {
        return method === 'post'
            ? 'Executing night audit balance & roll...'
            : 'Accessing night audit records...';
    }
    if (cleanUrl.includes('/reports')) {
        return 'Compiling hotel reports & analytics...';
    }
    if (cleanUrl.includes('/front-desk')) {
        return 'Synchronizing front desk room rack...';
    }
    if (cleanUrl.includes('/check-in-out')) {
        return 'Loading guest arrivals & departures...';
    }
    if (cleanUrl.includes('/dashboard')) {
        return 'Preparing your dashboard...';
    }
    if (cleanUrl.includes('/reservations') || cleanUrl.includes('/my-reservations') || cleanUrl.includes('/booking')) {
        return 'Accessing reservation folio...';
    }
    if (cleanUrl.includes('/rooms')) {
        return 'Updating room inventory & status...';
    }
    if (cleanUrl.includes('/staff') || cleanUrl.includes('/users') || cleanUrl.includes('/roles')) {
        return 'Loading personnel & permissions...';
    }
    if (cleanUrl.includes('/payments') || cleanUrl.includes('/payment-verifications')) {
        return 'Retrieving financial transactions...';
    }
    if (cleanUrl.includes('/audit-logs')) {
        return 'Loading system audit trail...';
    }

    return 'Preparing your Grandview experience...';
}

interface ProviderProps {
    children: ReactNode;
    /**
     * Threshold in ms before the loader is shown.
     * Prevents visual flashing on instantaneous transitions (< 200ms).
     * Defaults to 200ms.
     */
    delayThreshold?: number;
}

export function GrandviewLoadingProvider({ children, delayThreshold = 200 }: ProviderProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [isFadingOut, setIsFadingOut] = useState(false);
    const [message, setMessage] = useState('Preparing your Grandview experience...');
    const [subtext, setSubtext] = useState<string | undefined>(undefined);
    const [progress, setProgress] = useState<number | undefined>(undefined);

    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const fadeTimerRef = useRef<NodeJS.Timeout | null>(null);
    const isManualTriggerRef = useRef(false);

    const stopLoading = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }

        setIsFadingOut(true);
        if (fadeTimerRef.current) {
            clearTimeout(fadeTimerRef.current);
        }

        fadeTimerRef.current = setTimeout(() => {
            setIsLoading(false);
            setIsFadingOut(false);
            setProgress(undefined);
            setSubtext(undefined);
            isManualTriggerRef.current = false;
        }, 220);
    }, []);

    const showLoader = useCallback((customMessage?: string, customSubtext?: string) => {
        isManualTriggerRef.current = true;
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        if (fadeTimerRef.current) {
            clearTimeout(fadeTimerRef.current);
            fadeTimerRef.current = null;
        }

        setIsFadingOut(false);
        setMessage(customMessage || 'Preparing your Grandview experience...');
        setSubtext(customSubtext);
        setIsLoading(true);
    }, []);

    const hideLoader = useCallback(() => {
        stopLoading();
    }, [stopLoading]);

    // Listen to Inertia router events to ensure loaders are safely and immediately dismissed on finish or errors
    useEffect(() => {
        const removeFinish = router.on('finish', () => {
            stopLoading();
        });

        const removeCancel = router.on('cancel', () => {
            stopLoading();
        });

        const removeError = router.on('error', () => {
            stopLoading();
        });

        const removeHttpException = router.on('httpException', () => {
            stopLoading();
        });

        const removeNetworkError = router.on('networkError', () => {
            stopLoading();
        });

        return () => {
            removeFinish();
            removeCancel();
            removeError();
            removeHttpException();
            removeNetworkError();
            if (timerRef.current) clearTimeout(timerRef.current);
            if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
        };
    }, [stopLoading]);

    const contextValue = useMemo<LoadingContextType>(() => ({
        isLoading,
        showLoader,
        hideLoader,
        setMessage,
        setProgress,
    }), [isLoading, showLoader, hideLoader]);

    return (
        <LoadingContext.Provider value={contextValue}>
            {children}
            {isLoading && (
                <GrandviewLoader
                    message={message}
                    subtext={subtext}
                    progress={progress}
                    className={isFadingOut ? 'opacity-0 pointer-events-none transition-opacity duration-200' : 'opacity-100 transition-opacity duration-200'}
                />
            )}
        </LoadingContext.Provider>
    );
}

export default GrandviewLoadingProvider;
