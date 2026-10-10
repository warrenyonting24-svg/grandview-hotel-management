import { Link, router } from '@inertiajs/react';
import {
    BedDouble,
    CalendarClock,
    FileQuestion,
    FileText,
    HelpCircle,
    Info,
    LogOut,
    MoreVertical,
    PhoneCall,
    Receipt,
    Shield,
    User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

interface CustomerThreeDotMenuProps {
    className?: string;
}

export function CustomerThreeDotMenu({ className }: CustomerThreeDotMenuProps) {
    const [helpDialogOpen, setHelpDialogOpen] = useState(false);
    const [conciergeDialogOpen, setConciergeDialogOpen] = useState(false);
    const [guidelinesDialogOpen, setGuidelinesDialogOpen] = useState(false);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        className={`size-9 rounded-lg border border-border text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-[#C8A96B] ${className || ''}`}
                        aria-label="Guest Assistance & Hotel Information"
                        title="Guest Assistance & Hotel Information"
                        id="customer-assistance-menu-button"
                    >
                        <HelpCircle className="h-4 w-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 p-1.5 shadow-lg border-border bg-card">
                    <DropdownMenuLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Guest Assistance & Info
                    </DropdownMenuLabel>

                    <DropdownMenuItem
                        onSelect={() => setConciergeDialogOpen(true)}
                        className="cursor-pointer gap-2.5 py-2 text-xs"
                    >
                        <PhoneCall className="h-4 w-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                        <div>
                            <span className="font-medium text-foreground block">Front Desk & Concierge</span>
                            <span className="text-[10px] text-muted-foreground">24/7 hotline and guest support</span>
                        </div>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                        onSelect={() => setGuidelinesDialogOpen(true)}
                        className="cursor-pointer gap-2.5 py-2 text-xs"
                    >
                        <Info className="h-4 w-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                        <div>
                            <span className="font-medium text-foreground block">Stay & Check-In Policies</span>
                            <span className="text-[10px] text-muted-foreground">Arrival times & ID requirements</span>
                        </div>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                        onSelect={() => setHelpDialogOpen(true)}
                        className="cursor-pointer gap-2.5 py-2 text-xs"
                    >
                        <HelpCircle className="h-4 w-4 text-[#8C6D27] dark:text-[#D8B56D]" />
                        <div>
                            <span className="font-medium text-foreground block">Frequently Asked Questions</span>
                            <span className="text-[10px] text-muted-foreground">Payments, folios & bookings</span>
                        </div>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            {/* Concierge Dialog */}
            <Dialog open={conciergeDialogOpen} onOpenChange={setConciergeDialogOpen}>
                <DialogContent className="max-w-md border-border bg-card text-foreground">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 font-serif text-lg text-[#8C6D27] dark:text-[#D8B56D]">
                            <PhoneCall className="h-5 w-5 text-[#8C6D27] dark:text-[#D8B56D]" />
                            Grandview Front Desk & Concierge
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            24/7 dedicated guest hospitality assistance during your stay.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2 text-xs text-muted-foreground">
                        <div className="rounded-xl bg-muted/30 p-3 border border-border">
                            <p className="font-semibold text-foreground">Front Desk Direct Hotline:</p>
                            <p className="text-sm font-mono mt-1 text-[#8C6D27] dark:text-[#D8B56D] font-bold">+63 (2) 8123-4567</p>
                        </div>
                        <div className="rounded-xl bg-muted/30 p-3 border border-border">
                            <p className="font-semibold text-foreground">Concierge Email:</p>
                            <p className="text-sm font-mono mt-1 text-foreground">concierge@grandviewhotel.com</p>
                        </div>
                        <div className="rounded-xl bg-muted/30 p-3 border border-border">
                            <p className="font-semibold text-foreground">Front Desk Operating Hours:</p>
                            <p className="mt-1">24 Hours / 7 Days a Week. Bell service and baggage storage available anytime.</p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" size="sm" className="border-border text-foreground hover:bg-muted" onClick={() => setConciergeDialogOpen(false)}>
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Hotel Policies Dialog */}
            <Dialog open={guidelinesDialogOpen} onOpenChange={setGuidelinesDialogOpen}>
                <DialogContent className="max-w-md border-border bg-card text-foreground">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 font-serif text-lg text-[#8C6D27] dark:text-[#D8B56D]">
                            <Info className="h-5 w-5 text-[#8C6D27] dark:text-[#D8B56D]" />
                            Stay & Check-In Policies
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            Standard arrival, departure, and verification procedures.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 py-2 text-xs text-muted-foreground">
                        <div className="border-b border-border pb-2">
                            <span className="font-semibold text-foreground">Check-in:</span> From 2:00 PM. Early check-in is subject to room availability upon arrival.
                        </div>
                        <div className="border-b border-border pb-2">
                            <span className="font-semibold text-foreground">Check-out:</span> Until 12:00 PM (Noon). Late check-out requests may incur nominal hourly rates.
                        </div>
                        <div className="border-b border-border pb-2">
                            <span className="font-semibold text-foreground">Identification:</span> A valid government-issued photo ID (Passport, Driver's License, UMID) matching the reservation name is required at check-in.
                        </div>
                        <div>
                            <span className="font-semibold text-foreground">Payment Verification:</span> Online bank transfers or e-wallet payments require proof of payment verification prior to room key release.
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" size="sm" className="border-border text-foreground hover:bg-muted" onClick={() => setGuidelinesDialogOpen(false)}>
                            Understood
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* FAQs Dialog */}
            <Dialog open={helpDialogOpen} onOpenChange={setHelpDialogOpen}>
                <DialogContent className="max-w-lg border-border bg-card text-foreground">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 font-serif text-lg text-[#8C6D27] dark:text-[#D8B56D]">
                            <HelpCircle className="h-5 w-5 text-[#8C6D27] dark:text-[#D8B56D]" />
                            Frequently Asked Questions
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            Helpful guidance for managing your booking and payments.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2 text-xs text-muted-foreground max-h-[60vh] overflow-y-auto pr-1">
                        <div>
                            <p className="font-semibold text-foreground">How do I verify my online payment?</p>
                            <p className="mt-0.5">When booking with Bank Transfer or GCash, enter your transaction reference number. Our finance desk verifies all transactions promptly, usually within 1-2 hours.</p>
                        </div>
                        <div>
                            <p className="font-semibold text-foreground">Can I pay upon check-in?</p>
                            <p className="mt-0.5">Yes! You can choose "Cash at Front Desk" when completing your reservation and settle your bill upon arrival.</p>
                        </div>
                        <div>
                            <p className="font-semibold text-foreground">Where can I view my Folio / Invoice?</p>
                            <p className="mt-0.5">Navigate to "My Reservations", select your stay, and click "Folio / Invoice" to review all accommodation charges and payments.</p>
                        </div>
                        <div>
                            <p className="font-semibold text-foreground">How do I update my profile details?</p>
                            <p className="mt-0.5">Go to your Profile page from the top navigation to update your contact information and display name.</p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" size="sm" className="border-border text-foreground hover:bg-muted" onClick={() => setHelpDialogOpen(false)}>
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
