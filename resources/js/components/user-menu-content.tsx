import { Link, router } from '@inertiajs/react';
import { LogOut, Moon, Settings, Sun, User as UserIcon } from 'lucide-react';
import {
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useGrandviewLoading } from '@/components/grandview-loading-provider';
import { UserInfo } from '@/components/user-info';
import { useAppearance } from '@/hooks/use-appearance';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { logout } from '@/routes';
import { edit as editProfile } from '@/routes/profile';
import type { User } from '@/types';

type Props = {
    user: User;
};

export function UserMenuContent({ user }: Props) {
    const cleanup = useMobileNavigation();
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const { showLoader } = useGrandviewLoading();
    const isDark = resolvedAppearance === 'dark';

    const handleLogout = () => {
        cleanup();
        showLoader('Signing out...', 'Safely closing your Grandview session...');
        router.flushAll();
    };

    return (
        <div className="w-full">
            <DropdownMenuLabel className="px-3 py-2.5 font-normal">
                <div className="flex items-center gap-2.5 text-left text-sm">
                    <UserInfo user={user} showEmail={true} textColor="dark" />
                </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="my-1 bg-border" />
            <DropdownMenuItem asChild className="group flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus:bg-muted">
                <Link className="flex w-full cursor-pointer items-center" href={editProfile()}>
                    <UserIcon className="mr-2.5 size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                    <span>Profile</span>
                </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="group flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus:bg-muted">
                <Link className="flex w-full cursor-pointer items-center" href={editProfile()}>
                    <Settings className="mr-2.5 size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                    <span>Settings</span>
                </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
                className="group flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus:bg-muted"
                onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
            >
                {isDark ? (
                    <Sun className="mr-2.5 size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                ) : (
                    <Moon className="mr-2.5 size-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                )}
                <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-1 bg-border" />
            <DropdownMenuItem asChild className="group flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus:bg-destructive/10">
                <Link
                    className="flex w-full cursor-pointer items-center"
                    href={logout()}
                    as="button"
                    onClick={handleLogout}
                    data-test="logout-button"
                >
                    <LogOut className="mr-2.5 size-4 text-destructive" />
                    <span>Log out</span>
                </Link>
            </DropdownMenuItem>
        </div>
    );
}
