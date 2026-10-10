import { router } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { moveRoom } from '@/actions/App/Http/Controllers/ReservationController';
import { NativeSelect } from '@/components/native-select';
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
import { formatCurrency, titleize } from '@/lib/format';
import type { Reservation, Room } from '@/types';

type FrontDeskRoomMoveModalProps = {
    target: (Reservation & { room?: { room_number?: string } | null }) | null;
    availableRooms: Room[];
    open: boolean;
    onClose: () => void;
};

export function FrontDeskRoomMoveModal({
    target,
    availableRooms,
    open,
    onClose,
}: FrontDeskRoomMoveModalProps) {
    const [destinationRoomId, setDestinationRoomId] = useState<string>('');
    const [reason, setReason] = useState<string>('Guest request');
    const [notes, setNotes] = useState<string>('');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isMoving, setIsMoving] = useState<boolean>(false);

    if (!target) return null;

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!target || !destinationRoomId) return;

        setIsMoving(true);
        setErrors({});

        router.post(
            moveRoom.url(target.id),
            {
                to_room_id: parseInt(destinationRoomId, 10),
                reason,
                notes: notes.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsMoving(false);
                    setDestinationRoomId('');
                    setNotes('');
                    onClose();
                },
                onError: (errs) => {
                    setErrors(errs);
                    setIsMoving(false);
                },
            },
        );
    }

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="font-serif text-xl">Room Move / In-House Transfer</DialogTitle>
                    <DialogDescription className="text-xs">
                        Transfer in-house reservation to a clean, available room. Old room will transition to Cleaning.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                    {errors.room_move && (
                        <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-destructive">
                            {errors.room_move}
                        </div>
                    )}

                    <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Guest:</span>
                            <span className="font-semibold text-foreground">
                                {target.guest ? `${target.guest.first_name} ${target.guest.last_name}` : 'In-House Guest'}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Current Room:</span>
                            <span className="font-serif font-bold text-foreground">
                                Room {target.room?.room_number ?? '—'}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Reservation:</span>
                            <span className="font-mono text-brand-burgundy dark:text-rose-400">
                                {target.reservation_number}
                            </span>
                        </div>
                    </div>

                    <div>
                        <Label htmlFor="destination_room" className="text-[11px]">
                            Destination Room (Clean & Ready)
                        </Label>
                        <NativeSelect
                            id="destination_room"
                            value={destinationRoomId}
                            onChange={(e) => setDestinationRoomId(e.target.value)}
                            className="mt-1 h-9 text-xs"
                            required
                        >
                            <option value="">Select clean, available destination room...</option>
                            {availableRooms.map((rm) => (
                                <option key={rm.id} value={rm.id}>
                                    Room {rm.room_number} (Floor {rm.floor} · {titleize(rm.room_type)} · {formatCurrency(rm.price_per_night)}/nt)
                                </option>
                            ))}
                        </NativeSelect>
                        {errors.to_room_id && (
                            <p className="mt-1 text-[11px] text-destructive">{errors.to_room_id}</p>
                        )}
                    </div>

                    <div>
                        <Label htmlFor="move_reason" className="text-[11px]">
                            Reason for Move
                        </Label>
                        <NativeSelect
                            id="move_reason"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="mt-1 h-9 text-xs"
                        >
                            <option value="Guest request">Guest request</option>
                            <option value="Room maintenance issue">Room maintenance issue</option>
                            <option value="Complimentary upgrade">Complimentary upgrade</option>
                            <option value="Noise complaint">Noise complaint</option>
                            <option value="Other operational reason">Other operational reason</option>
                        </NativeSelect>
                    </div>

                    <div>
                        <Label htmlFor="move_notes" className="text-[11px]">
                            Move Notes (Optional)
                        </Label>
                        <Input
                            id="move_notes"
                            placeholder="Additional staff operational notes..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="mt-1 h-9 text-xs"
                        />
                    </div>

                    <DialogFooter className="mt-4 gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isMoving}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            size="sm"
                            disabled={isMoving || !destinationRoomId}
                            className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover"
                        >
                            {isMoving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                            Execute Room Move
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
