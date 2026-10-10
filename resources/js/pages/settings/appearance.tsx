import { Head } from '@inertiajs/react';
import {
    Check,
    Monitor,
    Moon,
    Palette,
    Sparkles,
    Sun,
} from 'lucide-react';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { type Appearance, useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';

export default function AppearancePage() {
    const { appearance, resolvedAppearance, updateAppearance } = useAppearance();

    const themes: {
        value: Appearance;
        title: string;
        description: string;
        icon: React.ComponentType<{ className?: string }>;
        previewBg: string;
        accentBg: string;
        previewBorder: string;
    }[] = [
        {
            value: 'dark',
            title: 'Dark Theme',
            description: 'Deep navy background (#0B132B) with warm gold and burgundy accents. Recommended for low-light environments.',
            icon: Moon,
            previewBg: 'bg-[#0B132B]',
            accentBg: 'bg-[#722F37]',
            previewBorder: 'border-[#233554]',
        },
        {
            value: 'light',
            title: 'Light Theme',
            description: 'Warm ivory canvas (#F8F5EE) with dark navy typography and burgundy primary actions.',
            icon: Sun,
            previewBg: 'bg-[#F8F5EE]',
            accentBg: 'bg-[#722F37]',
            previewBorder: 'border-amber-200/60',
        },
        {
            value: 'system',
            title: 'System Preference',
            description: 'Automatically adapts to your device or browser operating system color scheme.',
            icon: Monitor,
            previewBg: 'bg-gradient-to-r from-[#F8F5EE] to-[#0B132B]',
            accentBg: 'bg-[#C8A96B]',
            previewBorder: 'border-border',
        },
    ];

    return (
        <div className="space-y-6">
            <Head title="Appearance settings" />

            {/* Theme Selection */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Theme Preference"
                        description="Select your preferred color scheme across the hotel operations workspace."
                    />
                    <Badge
                        variant="outline"
                        className="border-[#C8A96B]/50 bg-[#C8A96B]/10 text-brand-gold-soft font-semibold text-xs self-start sm:self-auto"
                    >
                        Active: {appearance.toUpperCase()} ({resolvedAppearance})
                    </Badge>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    {themes.map((theme) => {
                        const Icon = theme.icon;
                        const isSelected = appearance === theme.value;

                        return (
                            <button
                                key={theme.value}
                                type="button"
                                onClick={() => updateAppearance(theme.value)}
                                className={cn(
                                    'group relative flex flex-col justify-between rounded-xl border p-4 text-left transition-all shadow-2xs',
                                    isSelected
                                        ? 'border-brand-burgundy/80 bg-brand-burgundy/5 ring-2 ring-brand-burgundy'
                                        : 'border-border/80 bg-background/50 hover:border-brand-burgundy/40 hover:bg-background/80',
                                )}
                            >
                                <div className="space-y-3">
                                    {/* Visual preview swatch */}
                                    <div
                                        className={cn(
                                            'h-20 w-full rounded-lg border p-2 flex flex-col justify-between overflow-hidden shadow-inner',
                                            theme.previewBg,
                                            theme.previewBorder,
                                        )}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex gap-1">
                                                <span className="size-2 rounded-full bg-rose-500/80" />
                                                <span className="size-2 rounded-full bg-amber-500/80" />
                                                <span className="size-2 rounded-full bg-emerald-500/80" />
                                            </div>
                                            <div
                                                className={cn(
                                                    'h-3 w-8 rounded text-[8px] font-mono flex items-center justify-center text-white',
                                                    theme.accentBg,
                                                )}
                                            >
                                                HMS
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <div className="h-2 w-12 rounded bg-white/40" />
                                            <div className="h-2 w-6 rounded bg-[#C8A96B]/80" />
                                        </div>
                                    </div>

                                    {/* Title & Description */}
                                    <div>
                                        <div className="flex items-center justify-between">
                                            <div className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                                                <Icon className="size-3.5 text-brand-burgundy dark:text-[#C8A96B]" />
                                                {theme.title}
                                            </div>
                                            {isSelected && (
                                                <span className="flex size-4 items-center justify-center rounded-full bg-brand-burgundy text-white">
                                                    <Check className="size-2.5 stroke-[3]" />
                                                </span>
                                            )}
                                        </div>
                                        <p className="mt-1.5 text-[11px] text-muted-foreground leading-relaxed">
                                            {theme.description}
                                        </p>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Brand Colors Reference */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                    <div className="font-semibold text-xs text-foreground flex items-center gap-2">
                        <Sparkles className="size-4 text-[#C8A96B]" />
                        Grandview Brand Color System
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                        Cohesive across both modes
                    </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-xl border border-border/60 bg-background/50 p-3 space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="size-4 rounded-full bg-[#0B132B] border border-white/20" />
                            <span className="font-semibold text-foreground">Deep Navy</span>
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">#0B132B</div>
                        <p className="text-[10px] text-muted-foreground">Dark mode base &amp; sidebar</p>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-background/50 p-3 space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="size-4 rounded-full bg-[#722F37] border border-white/20" />
                            <span className="font-semibold text-foreground">Burgundy</span>
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">#722F37</div>
                        <p className="text-[10px] text-muted-foreground">Primary buttons &amp; active links</p>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-background/50 p-3 space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="size-4 rounded-full bg-[#C8A96B] border border-white/20" />
                            <span className="font-semibold text-foreground">Warm Gold</span>
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">#C8A96B</div>
                        <p className="text-[10px] text-muted-foreground">Brand highlights &amp; numbers</p>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-background/50 p-3 space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="size-4 rounded-full bg-[#F8F5EE] border border-black/10" />
                            <span className="font-semibold text-foreground">Ivory Cream</span>
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">#F8F5EE</div>
                        <p className="text-[10px] text-muted-foreground">Light canvas &amp; card surfaces</p>
                    </div>
                </div>
            </div>
        </div>
    );
}

AppearancePage.layout = {
    breadcrumbs: [
        {
            title: 'Appearance settings',
            href: editAppearance(),
        },
    ],
};
