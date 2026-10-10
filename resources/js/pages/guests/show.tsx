import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    ArrowRightLeft,
    BedDouble,
    Calendar,
    CheckCircle,
    ChevronLeft,
    ChevronRight,
    Clock,
    CreditCard,
    DollarSign,
    Edit,
    FileText,
    History,
    Loader2,
    Mail,
    MapPin,
    Phone,
    Plus,
    ShieldAlert,
    UserCheck,
    UserPlus,
    Users,
    UserX,
} from 'lucide-react';
import { useState } from 'react';
import GuestController, {
    edit,
    index,
    merge as mergeAction,
} from '@/actions/App/Http/Controllers/GuestController';
import { create as createReservation, show as showReservation } from '@/actions/App/Http/Controllers/ReservationController';
import Heading from '@/components/heading';
import { NativeSelect } from '@/components/native-select';
import { PageShell } from '@/components/page-shell';
import ReservationStatusBadge from '@/components/reservation-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency, titleize } from '@/lib/format';
import type { DuplicateMatch, Guest, PaginatedData, Reservation } from '@/types';

export type RoomMoveHistoryItem = {
    id: number;
    reservation_id: number;
    reservation_number: string;
    from_room_number?: string;
    to_room_number?: string;
    from_room?: { room_number: string };
    to_room?: { room_number: string };
    moved_at?: string | null;
    moved_by?: string;
    user?: { id: number; name: string };
    reason?: string | null;
    notes?: string | null;
};

type Props = {
    guest: Guest;
    reservations?: PaginatedData<Reservation> | Reservation[];
    currentReservation?: Reservation | null;
    upcomingReservation?: Reservation | null;
    roomMoves?: RoomMoveHistoryItem[];
    stats?: {
        total_stays: number;
        total_reservations: number;
        completed_count: number;
        upcoming_count: number;
        cancellation_count: number;
        no_show_count: number;
        last_stay?: string | null;
    };
    financials?: {
        total_charges: number | string;
        total_paid: number | string;
        outstanding_balance: number | string;
    };
    potentialDuplicates?: DuplicateMatch[];
    canView?: boolean;
    canEdit?: boolean;
    canManage?: boolean;
    canUpdateStayDetails?: boolean;
    canCreateReservation?: boolean;
    canMerge?: boolean;
    canToggleStatus?: boolean;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
        const d = new Date(dateStr);
        return d.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    } catch {
        return dateStr;
    }
};

export default function ShowGuest({
    guest,
    reservations,
    currentReservation,
    upcomingReservation,
    roomMoves = [],
    stats = {
        total_stays: 0,
        total_reservations: 0,
        completed_count: 0,
        upcoming_count: 0,
        cancellation_count: 0,
        no_show_count: 0,
        last_stay: null,
    },
    financials = {
        total_charges: '0.00',
        total_paid: '0.00',
        outstanding_balance: '0.00',
    },
    potentialDuplicates = [],
    canEdit,
    canManage,
    canUpdateStayDetails = false,
    canCreateReservation = true,
    canMerge = false,
}: Props) {
    const isAuthorizedToEdit = canEdit ?? canManage ?? false;

    // Safely extract reservation array whether passed as paginator or raw array
    const reservationList = Array.isArray(reservations)
        ? (reservations ?? [])
        : (reservations?.data ?? []);

    const totalReservationsCount = Array.isArray(reservations)
        ? reservationList.length
        : (reservations?.total ?? reservationList.length);

    const [statusFilter, setStatusFilter] = useState<'all' | 'in_house' | 'upcoming' | 'completed' | 'cancelled' | 'no_show'>('all');
    const [mergeModalOpen, setMergeModalOpen] = useState(false);
    const [stayDetailsModalOpen, setStayDetailsModalOpen] = useState(false);
    const [stayNotes, setStayNotes] = useState(guest?.notes ?? '');
    const [isSavingStayNotes, setIsSavingStayNotes] = useState(false);
    const [selectedTargetGuestId, setSelectedTargetGuestId] = useState<string>('');
    const [mergeReason, setMergeReason] = useState<string>('Duplicate profile cleanup');
    const [mergeNotes, setMergeNotes] = useState<string>('');
    const [isMerging, setIsMerging] = useState(false);
    const [mergeErrors, setMergeErrors] = useState<Record<string, string>>({});

    const today = new Date().toISOString().slice(0, 10);

    // If guest is missing or undefined
    if (!guest) {
        return (
            <PageShell className="max-w-6xl space-y-6">
                <div className="rounded-xl border border-border bg-card p-8 text-center space-y-4">
                    <p className="text-muted-foreground text-sm">Guest profile could not be located.</p>
                    <Button variant="outline" size="sm" asChild>
                        <Link href={index()} className="gap-1.5">
                            <ArrowLeft className="size-3.5" />
                            Back to Guests
                        </Link>
                    </Button>
                </div>
            </PageShell>
        );
    }

    // Filter reservations based on active tab
    const filteredReservations = reservationList.filter((r) => {
        if (!r) return false;
        if (statusFilter === 'all') return true;
        if (statusFilter === 'in_house') return r.status === 'checked_in';
        if (statusFilter === 'upcoming') {
            return (r.status === 'confirmed' || r.status === 'pending') && (r.check_in_date ?? '') >= today;
        }
        if (statusFilter === 'completed') return r.status === 'checked_out';
        if (statusFilter === 'cancelled') return r.status === 'cancelled';
        if (statusFilter === 'no_show') return r.status === 'no_show';
        return true;
    });

    // Room moves across all reservations (from controller or extracted safely)
    const allRoomMoves: RoomMoveHistoryItem[] = roomMoves.length > 0
        ? roomMoves
        : reservationList.flatMap((r) =>
            (r.room_moves ?? []).map((m) => ({
                id: m.id,
                reservation_id: r.id,
                reservation_number: r.reservation_number,
                from_room_number: m.from_room?.room_number ?? '—',
                to_room_number: m.to_room?.room_number ?? '—',
                moved_at: m.moved_at,
                moved_by: m.user?.name ?? 'Staff',
                reason: m.reason,
                notes: m.notes,
            })),
        );

    function handleMergeSubmit(e: React.FormEvent) {
        e.preventDefault();
        setIsMerging(true);
        setMergeErrors({});

        router.post(
            mergeAction.url(guest.id),
            {
                target_guest_id: selectedTargetGuestId,
                reason: mergeReason,
                notes: mergeNotes || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setMergeModalOpen(false);
                    setIsMerging(false);
                },
                onError: (errs) => {
                    setMergeErrors(errs);
                    setIsMerging(false);
                },
            },
        );
    }

    function handleSaveStayDetails(e: React.FormEvent) {
        e.preventDefault();
        setIsSavingStayNotes(true);
        router.patch(
            `/guests/${guest.id}/stay-details`,
            { notes: stayNotes },
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsSavingStayNotes(false);
                    setStayDetailsModalOpen(false);
                },
            },
        );
    }

    const isMerged = !!guest.merged_into_guest_id;
    const outstandingNum = typeof financials?.outstanding_balance === 'string'
        ? parseFloat(financials.outstanding_balance)
        : (financials?.outstanding_balance ?? 0);

    return (
        <>
            <Head title={`Guest Profile — ${guest.first_name} ${guest.last_name}`} />
            <PageShell className="max-w-6xl space-y-6">
                <Heading
                    eyebrow="Guest CRM Profile"
                    title={`${guest.first_name} ${guest.last_name}`}
                    description={`Guest Reference: ${guest.guest_number ?? `GST-${guest.id.toString().padStart(5, '0')}`} • Profile Registered ${formatDate(guest.created_at)}`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <Link href={index()} className="gap-1.5">
                                    <ArrowLeft className="size-3.5" />
                                    Back to Guests
                                </Link>
                            </Button>

                            {isMerged ? (
                                <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                                    Merged Profile
                                </Badge>
                            ) : guest.is_active ? (
                                <Badge variant="outline" className="border-brand-success/40 bg-brand-success/10 text-brand-success">
                                    Active Profile
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-muted-foreground">
                                    Inactive Profile
                                </Badge>
                            )}

                            {isAuthorizedToEdit && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={edit(guest)} className="gap-1.5">
                                        <Edit className="size-3.5" />
                                        Edit Profile
                                    </Link>
                                </Button>
                            )}

                            {!isAuthorizedToEdit && canUpdateStayDetails && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        setStayNotes(guest.notes ?? '');
                                        setStayDetailsModalOpen(true);
                                    }}
                                    className="gap-1.5"
                                >
                                    <FileText className="size-3.5" />
                                    Stay Details
                                </Button>
                            )}

                            {!isMerged && canCreateReservation && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link
                                        href={createReservation.url({
                                            query: { guest_id: guest.id },
                                        })}
                                        className="gap-1.5"
                                    >
                                        <Calendar className="size-3.5" />
                                        New Booking
                                    </Link>
                                </Button>
                            )}

                            {!isMerged && canMerge && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        setMergeModalOpen(true);
                                        setMergeErrors({});
                                    }}
                                    className="gap-1.5 text-muted-foreground hover:text-foreground"
                                >
                                    <Users className="size-3.5" />
                                    Merge Profile
                                </Button>
                            )}
                        </div>
                    }
                />

                {/* Merged Banner */}
                {isMerged && (
                    <div className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm shadow-sm">
                        <Users className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="flex-1">
                            <p className="font-semibold text-amber-800 dark:text-amber-300">
                                This Guest Profile Has Been Merged
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                This guest profile has been merged into{' '}
                                {guest.merged_into ? (
                                    <Link
                                        href={GuestController.show(guest.merged_into.id)}
                                        className="font-bold underline text-amber-900 dark:text-amber-200 hover:text-amber-700"
                                    >
                                        {guest.merged_into.first_name} {guest.merged_into.last_name}
                                    </Link>
                                ) : (
                                    'another profile'
                                )}
                                {guest.merged_at && ` on ${formatDateTime(guest.merged_at)}`}. Historical reservation references and records have been migrated.
                            </p>
                        </div>
                    </div>
                )}

                {/* In-House Stay Alert Banner if guest is currently checked in */}
                {currentReservation && (
                    <div className="flex items-center justify-between rounded-xl border border-brand-success/30 bg-brand-success/10 p-4 text-sm shadow-sm">
                        <div className="flex items-center gap-3">
                            <CheckCircle className="size-5 text-brand-success shrink-0" />
                            <div>
                                <p className="font-semibold text-foreground">
                                    Currently Checked In: {currentReservation.reservation_number}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {currentReservation.room ? `Room ${currentReservation.room.room_number} (${currentReservation.room.room_type})` : 'Room Assigned'} • Check-in: {formatDate(currentReservation.check_in_date)} → Check-out: {formatDate(currentReservation.check_out_date)}
                                </p>
                            </div>
                        </div>
                        <Button size="sm" variant="outline" className="border-brand-success/40 text-xs font-semibold" asChild>
                            <Link href={showReservation(currentReservation.id)}>
                                View Folio
                            </Link>
                        </Button>
                    </div>
                )}

                {/* Potential Duplicate Banner */}
                {!isMerged && potentialDuplicates.length > 0 && (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 text-sm shadow-sm space-y-3">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400" />
                                <h3 className="font-semibold text-amber-900 dark:text-amber-200">
                                    Potential Duplicate Records Detected ({potentialDuplicates.length})
                                </h3>
                            </div>
                            <Button
                                size="sm"
                                variant="outline"
                                className="border-amber-500/40 text-amber-800 hover:bg-amber-500/10 dark:text-amber-300"
                                onClick={() => {
                                    if (potentialDuplicates[0]) {
                                        setSelectedTargetGuestId(potentialDuplicates[0].guest.id.toString());
                                    }
                                    setMergeModalOpen(true);
                                }}
                            >
                                Review & Merge
                            </Button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {potentialDuplicates.map((dup) => (
                                <div
                                    key={dup.guest.id}
                                    className="flex items-center justify-between rounded-lg border border-border bg-card p-3 text-xs"
                                >
                                    <div>
                                        <div className="font-semibold text-sm">
                                            <Link
                                                href={GuestController.show(dup.guest.id)}
                                                className="hover:underline text-foreground"
                                            >
                                                {dup.guest.first_name} {dup.guest.last_name}
                                            </Link>{' '}
                                            <span className="text-muted-foreground font-normal">
                                                (GST-{dup.guest.id.toString().padStart(5, '0')})
                                            </span>
                                        </div>
                                        <div className="mt-1 flex flex-wrap gap-1">
                                            {dup.matched_fields.email && (
                                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                                                    Email Match
                                                </span>
                                            )}
                                            {dup.matched_fields.phone && (
                                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                                                    Phone Match
                                                </span>
                                            )}
                                            {dup.matched_fields.id_number && (
                                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                                                    ID Match
                                                </span>
                                            )}
                                            {dup.matched_fields.name && !dup.matched_fields.email && !dup.matched_fields.phone && (
                                                <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-muted-foreground">
                                                    Name Similarity
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-8 text-xs font-semibold text-brand-gold"
                                        onClick={() => {
                                            setSelectedTargetGuestId(dup.guest.id.toString());
                                            setMergeModalOpen(true);
                                        }}
                                    >
                                        Merge Into...
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Hotel Stay Profile & Financial KPI Strip */}
                <div className="grid grid-cols-2 divide-y overflow-hidden rounded-lg border border-border bg-card shadow-sm sm:grid-cols-4 sm:divide-x sm:divide-y-0 text-left">
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Total Stays
                        </p>
                        <p className="mt-1 font-serif text-2xl font-bold text-foreground">
                            {stats?.total_stays ?? 0}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {stats?.total_reservations ?? 0} total bookings
                        </p>
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Upcoming
                        </p>
                        <p className="mt-1 font-serif text-2xl font-bold text-foreground">
                            {stats?.upcoming_count ?? 0}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {stats?.last_stay ? `Last stay: ${formatDate(stats.last_stay)}` : 'No prior stays'}
                        </p>
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Billed Revenue
                        </p>
                        <p className="mt-1 font-serif text-2xl font-bold text-foreground">
                            {formatCurrency(financials?.total_charges)}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {formatCurrency(financials?.total_paid)} total paid
                        </p>
                    </div>
                    <div className="p-4 sm:p-5">
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Balance Due
                        </p>
                        <p className={`mt-1 font-serif text-2xl font-bold ${outstandingNum > 0 ? 'text-brand-burgundy' : 'text-brand-success'}`}>
                            {formatCurrency(financials?.outstanding_balance)}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {stats?.no_show_count ?? 0} no-shows • {stats?.cancellation_count ?? 0} cancelled
                        </p>
                    </div>
                </div>

                {/* Guest Details Cards */}
                <div className="grid gap-6 md:grid-cols-2">
                    {/* Identity & Contact Card */}
                    <div className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6 space-y-4">
                        <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">
                            Contact & Identity
                        </p>
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-muted-foreground text-xs">Full Name</dt>
                                <dd className="mt-0.5 font-medium">{guest.first_name} {guest.last_name}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">Date of Birth</dt>
                                <dd className="mt-0.5 font-medium">{formatDate(guest.date_of_birth)}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">Email Address</dt>
                                <dd className="mt-0.5 font-medium flex items-center gap-1.5">
                                    <Mail className="size-3.5 text-muted-foreground" />
                                    {guest.email || '—'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">Mobile Phone</dt>
                                <dd className="mt-0.5 font-medium flex items-center gap-1.5">
                                    <Phone className="size-3.5 text-muted-foreground" />
                                    {guest.phone || '—'}
                                </dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-muted-foreground text-xs">Address</dt>
                                <dd className="mt-0.5 font-medium flex items-start gap-1.5">
                                    <MapPin className="size-3.5 text-muted-foreground mt-0.5" />
                                    {[guest.address, guest.city, guest.country].filter(Boolean).join(', ') || '—'}
                                </dd>
                            </div>
                        </dl>
                    </div>

                    {/* Identification & Staff Notes */}
                    <div className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6 space-y-4">
                        <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">
                            Identification & Notes
                        </p>
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-muted-foreground text-xs">ID Type</dt>
                                <dd className="mt-0.5 font-medium capitalize">
                                    {guest.id_type ? titleize(guest.id_type) : '—'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">ID Number</dt>
                                <dd className="mt-0.5 font-mono font-medium">
                                    {guest.id_number || '—'}
                                </dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-muted-foreground text-xs">Internal Notes</dt>
                                <dd className="mt-0.5 text-sm text-muted-foreground italic bg-muted/20 p-2.5 rounded border border-border">
                                    {guest.notes || 'No internal notes on file.'}
                                </dd>
                            </div>
                        </dl>
                    </div>
                </div>

                {/* ── RESERVATION HISTORY SECTION ── */}
                <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
                    <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="text-brand-gold text-[11px] font-semibold tracking-[0.2em] uppercase">
                                Stay Records
                            </p>
                            <h2 className="font-serif text-lg font-semibold text-foreground">
                                Reservation History ({totalReservationsCount})
                            </h2>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { key: 'all', label: `All (${totalReservationsCount})` },
                                { key: 'in_house', label: 'In-House' },
                                { key: 'upcoming', label: `Upcoming (${stats?.upcoming_count ?? 0})` },
                                { key: 'completed', label: `Completed (${stats?.completed_count ?? 0})` },
                                { key: 'cancelled', label: `Cancelled (${stats?.cancellation_count ?? 0})` },
                                { key: 'no_show', label: `No-Show (${stats?.no_show_count ?? 0})` },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setStatusFilter(tab.key as any)}
                                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                                        statusFilter === tab.key
                                            ? 'bg-brand-burgundy text-white'
                                            : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-muted/40 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Reservation</th>
                                    <th className="px-4 py-3">Room</th>
                                    <th className="px-4 py-3">Dates</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Total Billed</th>
                                    <th className="px-4 py-3 text-right">Balance</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filteredReservations.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-4 py-8 text-center text-xs text-muted-foreground">
                                            No reservations found for this category.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredReservations.map((res) => {
                                        const remaining = Number(res.remaining_balance ?? 0);
                                        const isPaid = remaining <= 0;
                                        return (
                                            <tr key={res.id} className="hover:bg-muted/20 transition-colors">
                                                <td className="px-4 py-3 font-mono text-xs font-bold text-foreground">
                                                    <Link
                                                        href={showReservation(res.id)}
                                                        className="hover:underline text-brand-gold"
                                                    >
                                                        {res.reservation_number}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {res.room ? (
                                                        <div>
                                                            <span className="font-semibold text-xs">
                                                                Room {res.room.room_number}
                                                            </span>
                                                            <span className="text-muted-foreground text-xs ml-1 capitalize">
                                                                ({res.room.room_type})
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <div>
                                                        {formatDate(res.check_in_date)} → {formatDate(res.check_out_date)}
                                                    </div>
                                                    <div className="text-muted-foreground text-[10px]">
                                                        {res.number_of_nights} {res.number_of_nights === 1 ? 'night' : 'nights'}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <ReservationStatusBadge status={res.status} />
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-xs font-medium">
                                                    {formatCurrency(res.total_charges ?? res.total_amount)}
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-xs">
                                                    {isPaid ? (
                                                        <span className="text-brand-success font-semibold">Settled</span>
                                                    ) : (
                                                        <span className="text-brand-burgundy font-bold">
                                                            {formatCurrency(remaining)}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <Button size="sm" variant="ghost" className="h-7 text-xs" asChild>
                                                        <Link href={showReservation(res.id)}>
                                                            View
                                                        </Link>
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination if reservations is paginated */}
                    {reservations && !Array.isArray(reservations) && reservations.links && reservations.links.length > 3 && (
                        <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-6">
                            <p className="text-xs text-muted-foreground">
                                Showing {reservations.from ?? 0} to {reservations.to ?? 0} of {reservations.total ?? 0} reservations
                            </p>
                            <div className="flex items-center gap-1">
                                {reservations.links.map((link, idx) => (
                                    <Button
                                        key={idx}
                                        variant={link.active ? 'default' : 'outline'}
                                        size="sm"
                                        className={`h-7 px-2.5 text-xs ${link.active ? 'bg-brand-burgundy text-white hover:bg-brand-burgundy-hover' : ''}`}
                                        disabled={!link.url}
                                        asChild={!!link.url}
                                    >
                                        {link.url ? (
                                            <Link href={link.url} preserveScroll preserveState>
                                                <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                            </Link>
                                        ) : (
                                            <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                        )}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── ROOM MOVE & TRANSFER HISTORY ── */}
                {allRoomMoves.length > 0 && (
                    <div className="overflow-hidden rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6 space-y-4">
                        <div className="flex items-center gap-2">
                            <ArrowRightLeft className="size-4 text-brand-gold" />
                            <h2 className="font-serif text-lg font-semibold text-foreground">
                                Room Move History ({allRoomMoves.length})
                            </h2>
                        </div>
                        <div className="divide-y divide-border rounded-md border border-border">
                            {allRoomMoves.map((m) => (
                                <div key={m.id} className="p-3 text-xs space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 font-medium">
                                            <span className="font-mono font-bold text-foreground">
                                                {m.reservation_number}:
                                            </span>
                                            <span className="rounded bg-muted px-2 py-0.5">
                                                Room {m.from_room_number ?? m.from_room?.room_number ?? '—'}
                                            </span>
                                            <ArrowRight className="size-3 text-muted-foreground" />
                                            <span className="rounded bg-brand-burgundy/10 text-brand-burgundy dark:text-brand-gold px-2 py-0.5 font-bold">
                                                Room {m.to_room_number ?? m.to_room?.room_number ?? '—'}
                                            </span>
                                        </div>
                                        <span className="text-muted-foreground">
                                            {formatDateTime(m.moved_at)}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                                        <span>Reason: <strong className="text-foreground">{m.reason ?? 'Operational transfer'}</strong></span>
                                        {(m.moved_by || m.user) && <span>Staff: <strong className="text-foreground">{m.moved_by ?? m.user?.name}</strong></span>}
                                        {m.notes && <span>Notes: <em>{m.notes}</em></span>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ── MERGE AUDIT TRAIL ── */}
                {guest.merges_as_surviving && guest.merges_as_surviving.length > 0 && (
                    <div className="overflow-hidden rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6 space-y-4">
                        <div className="flex items-center gap-2">
                            <Users className="size-4 text-brand-gold" />
                            <h2 className="font-serif text-lg font-semibold text-foreground">
                                Consolidated Profiles Audit History ({guest.merges_as_surviving.length})
                            </h2>
                        </div>
                        <div className="divide-y divide-border rounded-md border border-border text-xs">
                            {guest.merges_as_surviving.map((m) => (
                                <div key={m.id} className="p-3 space-y-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="font-medium text-foreground">
                                            Merged source guest record #{m.source_guest_id}{' '}
                                            {m.source_guest && `(${m.source_guest.first_name} ${m.source_guest.last_name})`}{' '}
                                            — {m.reservations_moved_count} reservations transferred
                                        </p>
                                        <span className="text-muted-foreground">{formatDateTime(m.created_at)}</span>
                                    </div>
                                    <p className="text-muted-foreground">
                                        Reason: <strong className="text-foreground">{m.reason}</strong>
                                        {m.user && ` • Authorized by ${m.user.name}`}
                                    </p>
                                    {m.notes && (
                                        <p className="italic text-muted-foreground bg-muted/20 p-2 rounded">
                                            {m.notes}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </PageShell>

            {/* Merge Confirmation Dialog */}
            <Dialog open={mergeModalOpen} onOpenChange={setMergeModalOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-lg text-brand-burgundy dark:text-brand-gold">
                            Consolidate & Merge Guest Profiles
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Merge this guest record into a target surviving guest profile. All historical reservations, stay logs, folios, and payments will transfer to the surviving profile.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleMergeSubmit} className="space-y-4">
                        {mergeErrors.merge && (
                            <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
                                <AlertTriangle className="size-4 shrink-0" />
                                <span>{mergeErrors.merge}</span>
                            </div>
                        )}

                        <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-muted-foreground">Source Profile (Will be merged):</span>
                                <span className="font-mono font-bold">{guest.first_name} {guest.last_name} (GST-{guest.id.toString().padStart(5, '0')})</span>
                            </div>
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span>Reservations to transfer:</span>
                                <span className="font-bold text-foreground">{totalReservationsCount} records</span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="target_guest_id">Surviving / Target Guest Profile</Label>
                            {potentialDuplicates.length > 0 ? (
                                <NativeSelect
                                    id="target_guest_id"
                                    value={selectedTargetGuestId}
                                    onChange={(e) => setSelectedTargetGuestId(e.target.value)}
                                    required
                                >
                                    <option value="">Select target surviving profile...</option>
                                    {potentialDuplicates.map((dup) => (
                                        <option key={dup.guest.id} value={dup.guest.id}>
                                            {dup.guest.first_name} {dup.guest.last_name} (GST-{dup.guest.id.toString().padStart(5, '0')}) — {dup.guest.email || dup.guest.phone || 'No contact'}
                                        </option>
                                    ))}
                                </NativeSelect>
                            ) : (
                                <Input
                                    id="target_guest_id"
                                    type="number"
                                    placeholder="Enter target Guest ID..."
                                    value={selectedTargetGuestId}
                                    onChange={(e) => setSelectedTargetGuestId(e.target.value)}
                                    required
                                />
                            )}
                            {mergeErrors.target_guest_id && (
                                <p className="text-xs text-destructive">{mergeErrors.target_guest_id}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="merge_reason">Reason for Merge</Label>
                            <NativeSelect
                                id="merge_reason"
                                value={mergeReason}
                                onChange={(e) => setMergeReason(e.target.value)}
                                required
                            >
                                <option value="Duplicate profile cleanup">Duplicate profile cleanup</option>
                                <option value="Same email / contact details">Same email / contact details</option>
                                <option value="Guest request / identity verified">Guest request / identity verified</option>
                                <option value="Front-desk duplicate resolution">Front-desk duplicate resolution</option>
                                <option value="Other">Other</option>
                            </NativeSelect>
                            {mergeErrors.reason && (
                                <p className="text-xs text-destructive">{mergeErrors.reason}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="merge_notes">Notes (Optional)</Label>
                            <Input
                                id="merge_notes"
                                placeholder="Additional details or operational context..."
                                value={mergeNotes}
                                onChange={(e) => setMergeNotes(e.target.value)}
                            />
                            {mergeErrors.notes && (
                                <p className="text-xs text-destructive">{mergeErrors.notes}</p>
                            )}
                        </div>

                        <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-muted-foreground space-y-1">
                            <p className="font-semibold text-amber-800 dark:text-amber-300">Safety & Integrity Guarantee:</p>
                            <p>• Historical payments, folios, charges, and room transfers remain 100% intact.</p>
                            <p>• The source record will be archived with an auditable pointer to the surviving profile.</p>
                            <p>• Profiles with conflicting authenticated customer accounts are blocked from merging.</p>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setMergeModalOpen(false)}
                                disabled={isMerging}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isMerging || !selectedTargetGuestId}
                                className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover"
                            >
                                {isMerging ? 'Merging Profiles...' : 'Confirm & Merge'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Stay Details & Operational Notes Modal */}
            <Dialog open={stayDetailsModalOpen} onOpenChange={setStayDetailsModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={handleSaveStayDetails}>
                        <DialogHeader>
                            <DialogTitle className="font-serif text-lg">Update Stay Details & Preferences</DialogTitle>
                            <DialogDescription>
                                Record operational notes and guest stay preferences for {guest.first_name} {guest.last_name}.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-4">
                            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                                <ShieldAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                                <div>
                                    <p className="font-semibold">Operational Stay Notes Only</p>
                                    <p className="mt-0.5 text-muted-foreground leading-relaxed">
                                        Front Desk personnel may record operational stay preferences and reception remarks. Modification of protected personal data (legal name, email, phone, or identification credentials) requires Hotel Management authorization.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="stay-notes" className="text-xs font-medium">
                                    Operational Stay Notes & Preferences
                                </Label>
                                <Textarea
                                    id="stay-notes"
                                    rows={4}
                                    placeholder="e.g., Prefers high floor away from elevator, allergic to feathers, early check-in requested..."
                                    value={stayNotes}
                                    onChange={(e) => setStayNotes(e.target.value)}
                                    className="text-xs"
                                />
                            </div>
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setStayDetailsModalOpen(false)}
                                disabled={isSavingStayNotes}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                className="bg-[#851638] text-white hover:bg-[#6c122e]"
                                disabled={isSavingStayNotes}
                            >
                                {isSavingStayNotes && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                                Save Stay Details
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

ShowGuest.layout = {
    breadcrumbs: [
        { title: 'Guests', href: index() },
        { title: 'Guest Profile', href: '#' },
    ],
};
