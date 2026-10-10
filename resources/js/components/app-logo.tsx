import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

interface AppLogoProps {
    className?: string;
    textClassName?: string;
}

export default function AppLogo({ className, textClassName }: AppLogoProps = {}) {
    return (
        <div className={cn('flex items-center gap-3', className)}>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#C8A96B]/30 bg-brand-burgundy text-white shadow-xs">
                <AppLogoIcon className="font-serif text-lg leading-none font-medium text-[#F8F5EF]" />
            </div>
            <div className="min-w-0 text-left leading-none group-data-[collapsible=icon]:hidden">
                <div
                    className={cn(
                        'font-serif text-[14px] font-semibold tracking-[0.2em] text-[#0F1C2E] dark:text-[#F8F5EF] in-[[data-slot=sidebar]]:text-sidebar-foreground in-[.bg-sidebar]:text-sidebar-foreground',
                        textClassName
                    )}
                >
                    GRANDVIEW
                </div>
                <div className="mt-1 text-[8px] font-semibold tracking-[0.26em] text-[#C8A96B] uppercase">
                    HOTEL &amp; SUITES
                </div>
            </div>
        </div>
    );
}
