import { BedDouble } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
    src?: string | null;
    alt: string;
    className?: string;
    label?: string;
    caption?: string;
    interactive?: boolean;
};

export default function RoomImage({
    src,
    alt,
    className,
    label,
    caption,
    interactive = false,
}: Props) {
    return (
        <div
            className={cn(
                'group relative isolate overflow-hidden bg-brand-ivory-deep/60 rounded-2xl',
                className,
            )}
        >
            {src ? (
                <img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    className={cn(
                        'absolute inset-0 size-full object-cover',
                        interactive &&
                            'transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100',
                    )}
                />
            ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#16273D]/10 to-[#0F1C2E]/20 text-muted-foreground">
                    <div className="flex size-12 items-center justify-center rounded-full border border-[#C8A96B]/30 bg-white/70 shadow-xs dark:bg-card/70">
                        <span className="font-serif text-2xl font-bold text-[#7D1838]">
                            G
                        </span>
                    </div>
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-[#C8A96B] uppercase">
                        Grandview Suite
                    </span>
                </div>
            )}
            {label && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F1C2E]/95 via-[#0F1C2E]/70 to-transparent p-5 text-white">
                    <p className="font-serif text-xl font-medium leading-tight text-white">{label}</p>
                    {caption && (
                        <p className="mt-1 text-xs text-[#E9E2D7]/85">{caption}</p>
                    )}
                </div>
            )}
        </div>
    );
}
