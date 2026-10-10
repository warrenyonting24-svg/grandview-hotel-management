import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import type { User, UserRole } from '@/types';

const roleDisplayLabels: Record<UserRole, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    manager: 'Manager',
    front_desk: 'Front Desk',
    housekeeping: 'Housekeeping',
    finance: 'Finance',
    customer: 'Customer',
};

export function UserInfo({
    user,
    showEmail = false,
    textColor = 'auto',
}: {
    user: User;
    showEmail?: boolean;
    textColor?: 'dark' | 'light' | 'auto';
}) {
    const getInitials = useInitials();

    return (
        <>
            <Avatar className="size-8 shrink-0 overflow-hidden rounded-lg border border-[#C8A96B]/30">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className="rounded-lg bg-brand-burgundy font-serif text-[11px] font-semibold tracking-wide text-white">
                    {getInitials(user.name)}
                </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
                <span
                    className={cn(
                        'truncate text-[13px] font-semibold',
                        textColor === 'light'
                            ? 'text-sidebar-foreground'
                            : textColor === 'dark'
                              ? 'text-foreground'
                              : 'text-foreground group-data-[slot=sidebar-menu-button]:text-sidebar-foreground'
                    )}
                >
                    {user.name}
                </span>
                {showEmail && (
                    <span
                        className={cn(
                            'truncate text-[11px] font-normal',
                            textColor === 'light'
                                ? 'text-sidebar-foreground/75'
                                : textColor === 'dark'
                                  ? 'text-muted-foreground'
                                  : 'text-muted-foreground group-data-[slot=sidebar-menu-button]:text-sidebar-foreground/75'
                        )}
                    >
                        {user.email}
                    </span>
                )}
                <span
                    className={cn(
                        'truncate text-[10px] font-bold tracking-[0.14em] uppercase',
                        textColor === 'light'
                            ? 'text-[#C8A96B]'
                            : textColor === 'dark'
                              ? 'text-brand-gold-text dark:text-[#C8A96B]'
                              : 'text-brand-gold-text dark:text-[#C8A96B] group-data-[slot=sidebar-menu-button]:text-[#C8A96B]'
                    )}
                >
                    {roleDisplayLabels[user.role] ?? user.role}
                </span>
            </div>
        </>
    );
}
