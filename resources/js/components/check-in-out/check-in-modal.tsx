import { router } from '@inertiajs/react';
import { AlertCircle, AlertTriangle, CheckCircle2, FileText, Loader2, Printer } from 'lucide-react';
import { useState } from 'react';
import { checkIn } from '@/actions/App/Http/Controllers/CheckInOutController';
import { folio, registrationCard } from '@/actions/App/Http/Controllers/ReservationController';
import { RoomStatusBadge } from '@/components/room-status-badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatCurrency, titleize } from '@/lib/format';
import type { Reservation, RoomStatus } from '@/types';

type CheckInModalProps = {
    reservation: Reservation | null;
    open: boolean;
    onClose: () => void;
    onSuccess?: () => void;
};

const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export function CheckInModal({ reservation, open, onClose, onSuccess }: CheckInModalProps) {
    const [isCheckingIn, setIsCheckingIn] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!reservation) return null;

    const guestName = reservation.guest
        ? `${reservation.guest.first_name} ${reservation.guest.last_name}`
        : 'Guest';
    const remaining = Number(reservation.remaining_balance ?? reservation.total_amount);
    const isPaid = remaining <= 0;
    const roomStatus = (reservation.room?.status ?? 'available') as RoomStatus;
    const isRoomReady = roomStatus === 'available';

    function handleConfirm() {
        if (!reservation) return;
        setIsCheckingIn(true);
        setError(null);

        router.patch(
            checkIn.url(reservation.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsCheckingIn(false);
                    onClose();
                    onSuccess?.();
                },
                onError: (errs) => {
                    setError(errs.reservation || errs.general || 'Failed to check in reservation.');
                    setIsCheckingIn(false);
                },
            },
        );
    }

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="font-serif text-xl">Guest Check-In</DialogTitle>
                    <DialogDescription className="text-xs">
                        Confirm reservation arrival and check guest into their assigned room.
                    </DialogDescription>
                </DialogHeader>

                {error && (
                    <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
                        <AlertCircle className="size-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Reservation & Guest Summary */}
                <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-border/60 pb-2">
                        <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Guest Name
                            </span>
                            <p className="font-medium text-foreground text-sm">{guestName}</p>
                        </div>
                        <div className="text-right">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Reservation
                            </span>
                            <p className="font-mono font-semibold text-brand-burgundy dark:text-rose-400">
                                {reservation.reservation_number}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <div>
                            <span className="text-[10px] uppercase text-muted-foreground">Room</span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-serif font-bold text-foreground">
                                    Room {reservation.room?.room_number ?? 'Unassigned'}
                                </span>
                                {reservation.room && (
                                    <RoomStatusBadge status={roomStatus} />
                                )}
                            </div>
                        </div>

                        <div>
                            <span className="text-[10px] uppercase text-muted-foreground">Stay Dates</span>
                            <p className="font-medium text-foreground mt-0.5">
                                {formatDate(reservation.check_in_date)} → {formatDate(reservation.check_out_date)}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-border/60 pt-2">
                        <span className="text-muted-foreground">Folio Balance Status:</span>
                        {isPaid ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-brand-success">
                                <CheckCircle2 className="size-3.5" /> Paid in full
                            </span>
                        ) : (
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                                {formatCurrency(remaining)} outstanding
                            </span>
                        )}
                    </div>
                </div>

                {/* Readiness Notice */}
                {!isRoomReady && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="size-4 shrink-0" />
                        <span>
                            Room is currently marked <strong>{titleize(roomStatus)}</strong>. Confirming check-in will set it to <strong>Occupied</strong>.
                        </span>
                    </div>
                )}

                {/* Printable Documents & Links */}
                <div className="flex items-center justify-between pt-1 text-xs">
                    <a
                        href={registrationCard.url(reservation.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-brand-burgundy hover:underline"
                    >
                        <Printer className="size-3.5" /> Print Registration Card
                    </a>
                    <a
                        href={folio.url(reservation.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-brand-burgundy hover:underline"
                    >
                        <FileText className="size-3.5" /> View Folio
                    </a>
                </div>

                <DialogFooter className="mt-2 gap-2">
                    <Button variant="outline" size="sm" onClick={onClose} disabled={isCheckingIn}>
                        Cancel
                    </Button>
                    <Button
                        size="sm"
                        onClick={handleConfirm}
                        loading={isCheckingIn}
                        loadingText="Checking guest in..."
                        disabled={isCheckingIn}
                        className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover cursor-pointer"
                    >
                        Confirm & Check In
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
