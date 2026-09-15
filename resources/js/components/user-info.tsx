import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import type { User, UserRole } from '@/types';

const roleDisplayLabels: Record<UserRole, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin / Manager',
    front_desk: 'Front Desk',
    customer: 'Customer',
};

export function UserInfo({
    user,
    showEmail = false,
}: {
    user: User;
    showEmail?: boolean;
}) {
    const getInitials = useInitials();

    return (
        <>
            <Avatar className="h-7 w-7 overflow-hidden rounded-[3px]">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className="rounded-[3px] bg-brand-burgundy/80 text-[10px] font-semibold tracking-wide text-white">
                    {getInitials(user.name)}
                </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate text-[13px] font-medium text-sidebar-foreground">
                    {user.name}
                </span>
                {showEmail && (
                    <span className="truncate text-[11px] text-sidebar-foreground/50">
                        {user.email}
                    </span>
                )}
                <span className="truncate text-[10px] tracking-[0.06em] text-sidebar-foreground/45 uppercase">
                    {roleDisplayLabels[user.role] ?? user.role}
                </span>
            </div>
        </>
    );
}
