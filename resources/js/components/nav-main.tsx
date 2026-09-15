import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavGroup } from '@/types';

export function NavMain({ groups }: { groups: NavGroup[] }) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return groups.map((group) => (
        <SidebarGroup key={group.label} className="px-0 py-0 first:pt-0 [&+&]:mt-5">
            <SidebarGroupLabel className="mb-1 px-3 text-[10px] font-semibold tracking-[0.18em] text-sidebar-foreground/38">
                {group.label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                    const isActive =
                        !item.disabled && isCurrentOrParentUrl(item.href);
                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild={!item.disabled}
                                disabled={item.disabled}
                                isActive={isActive}
                                tooltip={{ children: item.title }}
                                className="rounded-xl border-0 py-2.5 text-[13px] font-normal text-sidebar-foreground/75 hover:bg-white/[0.08] hover:text-sidebar-foreground data-[active=true]:bg-white/[0.12] data-[active=true]:font-medium data-[active=true]:text-white transition-all"
                            >
                                {item.disabled ? (
                                    <span
                                        className="flex min-w-0 flex-1 items-center gap-2.5 px-3"
                                        aria-disabled="true"
                                    >
                                        {item.icon && (
                                            <item.icon className="size-[15px] shrink-0 opacity-50" />
                                        )}
                                        <span className="min-w-0 flex-1 truncate">
                                            {item.title}
                                        </span>
                                    </span>
                                ) : (
                                    <Link href={item.href} prefetch className="flex w-full items-center gap-2.5 px-3">
                                        {item.icon && (
                                            <item.icon
                                                className={`size-[15px] shrink-0 transition-all ${isActive ? 'text-[#C8A96B] opacity-100 scale-105' : 'opacity-50'}`}
                                            />
                                        )}
                                        <span className={isActive ? 'text-white font-medium' : ''}>{item.title}</span>
                                    </Link>
                                )}
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    ));
}
