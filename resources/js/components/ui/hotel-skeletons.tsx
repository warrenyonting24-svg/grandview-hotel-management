import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Skeleton placeholder for Customer and Staff Dashboard overviews.
 * Mirrors: Welcome banner + 3 KPI stat cards + Primary stay/quick-action card.
 */
export function DashboardSkeleton({ className }: { className?: string }) {
    return (
        <div className={cn('space-y-6', className)} aria-label="Loading dashboard" role="status">
            {/* Header / Welcome Banner skeleton */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-56 sm:w-72" />
                    <Skeleton className="h-4 w-40 sm:w-52" />
                </div>
                <div className="flex gap-2">
                    <Skeleton className="h-10 w-28 rounded-xl" />
                    <Skeleton className="h-10 w-32 rounded-xl" />
                </div>
            </div>

            {/* Quick Metrics KPI cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div
                        key={i}
                        className="rounded-2xl border border-border bg-card p-5 shadow-xs"
                    >
                        <div className="flex items-center justify-between">
                            <Skeleton className="h-3.5 w-24" />
                            <Skeleton className="size-8 rounded-lg" />
                        </div>
                        <Skeleton className="mt-3 h-7 w-16" />
                        <Skeleton className="mt-2 h-3 w-32" />
                    </div>
                ))}
            </div>

            {/* Main Content Card (Primary stay / overview) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-border pb-4">
                        <div className="space-y-1.5">
                            <Skeleton className="h-5 w-44" />
                            <Skeleton className="h-3 w-28" />
                        </div>
                        <Skeleton className="h-7 w-20 rounded-full" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                        <Skeleton className="h-16 rounded-xl" />
                        <Skeleton className="h-16 rounded-xl" />
                        <Skeleton className="h-16 rounded-xl" />
                    </div>
                    <div className="pt-2">
                        <Skeleton className="h-28 w-full rounded-xl" />
                    </div>
                </div>

                <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-10 w-full rounded-xl" />
                    <Skeleton className="h-10 w-full rounded-xl" />
                    <Skeleton className="h-10 w-full rounded-xl" />
                </div>
            </div>
        </div>
    );
}

/**
 * Skeleton placeholder for hotel data tables (Reservations, Payments, Housekeeping, Reports).
 * Mirrors: Search/filter bar + Table header + N realistic data rows.
 */
export function TableSkeleton({
    rows = 6,
    columns = 6,
    className,
}: {
    rows?: number;
    columns?: number;
    className?: string;
}) {
    return (
        <div className={cn('space-y-4', className)} aria-label="Loading table data" role="status">
            {/* Filter / Search header bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Skeleton className="h-10 w-64 rounded-xl" />
                <div className="flex items-center gap-2">
                    <Skeleton className="h-10 w-32 rounded-xl" />
                    <Skeleton className="h-10 w-28 rounded-xl" />
                </div>
            </div>

            {/* Table shell */}
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
                <div className="border-b border-border bg-muted/40 p-4">
                    <div className="grid grid-cols-6 gap-4">
                        {Array.from({ length: columns }).map((_, i) => (
                            <Skeleton key={i} className="h-3.5 w-16 sm:w-24" />
                        ))}
                    </div>
                </div>
                <div className="divide-y divide-border/60">
                    {Array.from({ length: rows }).map((_, rowIdx) => (
                        <div key={rowIdx} className="grid grid-cols-6 items-center gap-4 p-4">
                            <div className="space-y-1.5">
                                <Skeleton className="h-4 w-28 font-mono" />
                                <Skeleton className="h-2.5 w-16" />
                            </div>
                            <div className="space-y-1">
                                <Skeleton className="h-4 w-32" />
                                <Skeleton className="h-2.5 w-24" />
                            </div>
                            <Skeleton className="h-4 w-20" />
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-6 w-20 rounded-full" />
                            <div className="flex justify-end gap-1.5">
                                <Skeleton className="h-8 w-16 rounded-lg" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/**
 * Skeleton placeholder for room grids (e.g. Booking step 1 or Room rack).
 */
export function RoomGridSkeleton({ count = 3, className }: { count?: number; className?: string }) {
    return (
        <div className={cn('grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3', className)} aria-label="Loading rooms" role="status">
            {Array.from({ length: count }).map((_, i) => (
                <div
                    key={i}
                    className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs flex flex-col"
                >
                    <Skeleton className="h-48 w-full rounded-none" />
                    <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Skeleton className="h-5 w-32" />
                                <Skeleton className="h-5 w-20" />
                            </div>
                            <Skeleton className="h-3.5 w-44" />
                            <div className="flex gap-2 pt-1">
                                <Skeleton className="h-5 w-16 rounded-md" />
                                <Skeleton className="h-5 w-20 rounded-md" />
                            </div>
                        </div>
                        <div className="pt-3 border-t border-border flex items-center justify-between">
                            <Skeleton className="h-6 w-24" />
                            <Skeleton className="h-10 w-28 rounded-xl" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
