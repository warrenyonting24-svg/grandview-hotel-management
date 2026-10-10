import { Filter, RotateCcw, Search, X } from 'lucide-react';
import { NativeSelect } from '@/components/native-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { titleize } from '@/lib/format';

type FrontDeskFiltersProps = {
    search: string;
    onSearchChange: (value: string) => void;
    onSearchSubmit: (e: React.FormEvent) => void;
    selectedFloor: string;
    onFloorChange: (value: string) => void;
    allFloors: number[];
    selectedRoomType: string;
    onRoomTypeChange: (value: string) => void;
    allRoomTypes: string[];
    selectedStatus: string;
    onStatusChange: (value: string) => void;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
};

export function FrontDeskFilters({
    search,
    onSearchChange,
    onSearchSubmit,
    selectedFloor,
    onFloorChange,
    allFloors,
    selectedRoomType,
    onRoomTypeChange,
    allRoomTypes,
    selectedStatus,
    onStatusChange,
    hasActiveFilters,
    onClearFilters,
}: FrontDeskFiltersProps) {
    return (
        <div className="rounded-xl border border-border bg-card p-3 sm:p-4 shadow-2xs">
            <form onSubmit={onSearchSubmit} className="flex flex-col gap-3 lg:flex-row lg:items-center">
                {/* Search Bar */}
                <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search room #, guest name, or confirmation #…"
                        className="h-10 pl-9 pr-9 text-xs sm:text-sm bg-card w-full"
                        aria-label="Search rooms, guests, or reservations"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => {
                                onSearchChange('');
                                onSearchSubmit({ preventDefault: () => {} } as any);
                            }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                            title="Clear search text"
                            aria-label="Clear search input"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </div>

                {/* Filter Controls Row */}
                <div className="flex flex-wrap items-center gap-2">
                    {/* Floor Selector */}
                    <NativeSelect
                        value={selectedFloor}
                        onChange={(e) => onFloorChange(e.target.value)}
                        className="h-10 w-full sm:w-32 text-xs sm:text-sm bg-card flex-1 sm:flex-none"
                        aria-label="Filter by floor"
                    >
                        <option value="">All Floors</option>
                        {[...allFloors]
                            .sort((a, b) => Number(a) - Number(b))
                            .map((floor) => (
                                <option key={floor} value={floor}>
                                    Floor {floor}
                                </option>
                            ))}
                    </NativeSelect>

                    {/* Room Type Selector */}
                    <NativeSelect
                        value={selectedRoomType}
                        onChange={(e) => onRoomTypeChange(e.target.value)}
                        className="h-10 w-full sm:w-36 text-xs sm:text-sm bg-card flex-1 sm:flex-none"
                        aria-label="Filter by room type"
                    >
                        <option value="">All Types</option>
                        {allRoomTypes.map((type) => (
                            <option key={type} value={type}>
                                {titleize(type)}
                            </option>
                        ))}
                    </NativeSelect>

                    {/* Room Status Selector */}
                    <NativeSelect
                        value={selectedStatus}
                        onChange={(e) => onStatusChange(e.target.value)}
                        className="h-10 w-full sm:w-40 text-xs sm:text-sm bg-card flex-1 sm:flex-none"
                        aria-label="Filter by room status"
                    >
                        <option value="">All Statuses</option>
                        <option value="available">Ready (Available)</option>
                        <option value="occupied">Occupied</option>
                        <option value="cleaning">Cleaning</option>
                        <option value="maintenance">Maintenance</option>
                    </NativeSelect>

                    {/* Submit Filter Button */}
                    <Button type="submit" variant="outline" size="sm" className="h-10 text-xs sm:text-sm px-4 gap-1.5">
                        <Filter className="size-3.5" />
                        <span>Filter</span>
                    </Button>

                    {/* Reset Button */}
                    {hasActiveFilters && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onClearFilters}
                            className="h-10 px-3 text-xs sm:text-sm text-muted-foreground hover:text-foreground gap-1.5"
                            title="Reset all filters"
                            aria-label="Reset all active filters"
                        >
                            <RotateCcw className="size-3.5" />
                            <span className="hidden sm:inline">Reset</span>
                        </Button>
                    )}
                </div>
            </form>
        </div>
    );
}
