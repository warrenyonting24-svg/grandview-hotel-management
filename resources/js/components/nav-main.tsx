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
        <SidebarGroup key={group.label} className="px-0 py-0 first:pt-0 [&+&]:mt-5.5">
            <SidebarGroupLabel className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.20em] text-sidebar-foreground/45 uppercase">
                {group.label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1">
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
                                className="rounded-xl border-0 py-2.5 text-[13px] font-normal text-sidebar-foreground/80 transition-all hover:bg-white/[0.08] hover:text-white data-[active=true]:bg-brand-burgundy data-[active=true]:font-medium data-[active=true]:text-white"
                            >
                                {item.disabled ? (
                                    <span
                                        className="flex min-w-0 flex-1 items-center gap-2.5 px-3"
                                        aria-disabled="true"
                                    >
                                        {item.icon && (
                                            <item.icon className="size-4 shrink-0 opacity-50" />
                                        )}
                                        <span className="min-w-0 flex-1 truncate">
                                            {item.title}
                                        </span>
                                    </span>
                                ) : (
                                    <Link href={item.href} prefetch className="flex w-full items-center gap-2.5 px-3">
                                        {item.icon && (
                                            <item.icon
                                                className={`size-4 shrink-0 transition-all ${isActive ? 'text-[#C8A96B] opacity-100' : 'text-sidebar-foreground/70 opacity-60'}`}
                                            />
                                        )}
                                        <span className={`min-w-0 flex-1 truncate ${isActive ? 'font-medium text-white' : ''}`}>{item.title}</span>
                                        {item.badge !== undefined && item.badge !== null && item.badge !== '' && (
                                            <span className="ml-auto inline-flex items-center rounded-full bg-brand-burgundy/80 px-2 py-0.5 font-mono text-[10px] font-medium tracking-tight text-[#E2C78E]">
                                                {item.badge}
                                            </span>
                                        )}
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
