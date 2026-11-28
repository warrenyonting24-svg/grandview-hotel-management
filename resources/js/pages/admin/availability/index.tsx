import { Head, Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { PageShell } from '@/components/page-shell';
import { formatShortDate } from '@/lib/format';
import type { BreadcrumbItem } from '@/types';

type Cell =
    | { state: 'available' | 'maintenance' }
    | { state: 'confirmed' | 'pending'; reservation_id: number; reservation_number: string; guest_name: string };

type Row = {
    id: number;
    room_number: string;
    room_type: string;
    price_per_night: string | number;
    capacity: number;
    cells: Record<string, Cell>;
};

type Props = {
    dates: string[];
    rows: Row[];
    roomTypes: { id: number; name: string }[];
    filters: { start_date: string; room_type_id?: number | string | null };
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Availability Calendar', href: '/admin/availability' },
];

export default function AdminAvailability({ dates, rows, roomTypes, filters }: Props) {
    const [startDate, setStartDate] = useState(filters.start_date);
    const [roomTypeId, setRoomTypeId] = useState(filters.room_type_id ? String(filters.room_type_id) : '');

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        router.get('/admin/availability', {
            start_date: startDate,
            room_type_id: roomTypeId || undefined,
        });
    };

    return (
        <>
            <Head title="Availability Calendar — Grandview Hotel & Suites" />

            <PageShell width="wide" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="font-serif text-3xl font-semibold">Room Availability Calendar</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            14-day room schedule showing confirmed bookings, pending holds, and maintenance status.
                        </p>
                    </div>
                    <form onSubmit={handleFilter} className="flex flex-wrap gap-2">
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                        />
                        <select
                            value={roomTypeId}
                            onChange={(e) => setRoomTypeId(e.target.value)}
                            className="rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                        >
                            <option value="">All Room Types</option>
                            {roomTypes.map((rt) => (
                                <option key={rt.id} value={rt.id}>
                                    {rt.name}
                                </option>
                            ))}
                        </select>
                        <button
                            type="submit"
                            className="rounded-md bg-[#7D1838] px-4 py-1.5 text-sm font-medium text-white dark:bg-[#C8A96B] dark:text-stone-950"
                        >
                            Apply
                        </button>
                    </form>
                </div>

                <div className="flex flex-wrap gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-emerald-500/20 border border-emerald-500/40" /> Available</span>
                    <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-[#7D1838]/20 border border-[#7D1838]/40" /> Confirmed</span>
                    <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-amber-500/20 border border-amber-500/40" /> Pending Hold</span>
                    <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-orange-500/20 border border-orange-500/40" /> Maintenance</span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40">
                                <th className="sticky left-0 bg-muted/80 px-3 py-2.5 text-left font-semibold">Room</th>
                                {dates.map((d) => (
                                    <th key={d} className="min-w-[68px] px-2 py-2.5 text-center font-medium">
                                        {formatShortDate(d)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {rows.map((row) => (
                                <tr key={row.id}>
                                    <td className="sticky left-0 bg-card px-3 py-2 font-medium whitespace-nowrap border-r border-border">
                                        <div>Room {row.room_number}</div>
                                        <div className="text-[11px] font-normal text-muted-foreground">{row.room_type}</div>
                                    </td>
                                    {dates.map((d) => {
                                        const cell = row.cells[d];
                                        if (cell.state === 'confirmed' || cell.state === 'pending') {
                                            return (
                                                <td key={d} className="p-1">
                                                    <Link
                                                        href={`/reservations/${cell.reservation_id}`}
                                                        title={`${cell.reservation_number} — ${cell.guest_name}`}
                                                        className={`block truncate rounded px-1.5 py-1.5 text-center text-[11px] font-medium ${
                                                            cell.state === 'confirmed'
                                                                ? 'bg-[#7D1838]/15 text-[#7D1838] dark:bg-[#C8A96B]/20 dark:text-[#C8A96B]'
                                                                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                                        }`}
                                                    >
                                                        {cell.reservation_number.replace('RES-', '#')}
                                                    </Link>
                                                </td>
                                            );
                                        }
                                        if (cell.state === 'maintenance') {
                                            return (
                                                <td key={d} className="p-1">
                                                    <div className="rounded bg-orange-500/15 px-1 py-1.5 text-center text-[11px] text-orange-700 dark:text-orange-300">
                                                        Maint
                                                    </div>
                                                </td>
                                            );
                                        }
                                        return (
                                            <td key={d} className="p-1">
                                                <Link
                                                    href={`/reservations/create?room_id=${row.id}&check_in_date=${d}`}
                                                    className="block rounded bg-emerald-500/10 py-1.5 text-center text-[11px] text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                                                >
                                                    Free
                                                </Link>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </PageShell>
        </>
    );
}

AdminAvailability.layout = { breadcrumbs };
