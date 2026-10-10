import { Head } from '@inertiajs/react';
import React from 'react';
import { DocumentShell, type HotelInfo } from '@/components/document-shell';
import type { Reservation } from '@/types/reservations';

interface Props {
    reservation: Reservation;
    documentNumber: string;
    printedAt: string;
    hotelInfo: HotelInfo;
    backUrl?: string;
}

const formatDate = (dateStr?: string | null): string => {
    if (!dateStr) return '—';
    const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

const formatCurrency = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '—';
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function GuestRegistrationCard({
    reservation,
    documentNumber,
    printedAt,
    hotelInfo,
    backUrl,
}: Props) {
    const guest = reservation.guest;
    const room = reservation.room;

    return (
        <>
            <Head title={`Registration Card — ${reservation.reservation_number}`} />
            <DocumentShell
                title="GUEST REGISTRATION CARD"
                documentType="Registration"
                documentNumber={documentNumber}
                hotelInfo={hotelInfo}
                backUrl={backUrl}
                backLabel="Return"
            >
                <div className="space-y-6 text-xs text-slate-800">
                    {/* Top Meta Strip */}
                    <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-3 text-[11px]">
                        <div>
                            <span className="font-semibold text-slate-500 uppercase">Reservation Ref:</span>{' '}
                            <span className="font-mono font-bold text-slate-900">{reservation.reservation_number}</span>
                        </div>
                        <div>
                            <span className="font-semibold text-slate-500 uppercase">Status:</span>{' '}
                            <span className="font-semibold uppercase tracking-wider text-[#c59a5b]">
                                {reservation.status}
                            </span>
                        </div>
                        <div>
                            <span className="font-semibold text-slate-500 uppercase">Date of Reg:</span>{' '}
                            <span className="text-slate-700">
                                {new Date(printedAt).toLocaleString('en-US', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                })}
                            </span>
                        </div>
                    </div>

                    {/* Section 1: Guest Personal Information */}
                    <div>
                        <h2 className="border-b border-slate-300 pb-1 font-serif text-sm font-bold uppercase tracking-wider text-[#0f1c2e]">
                            1. Guest Information
                        </h2>
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 border border-slate-200 bg-slate-50/50 p-3.5">
                            <div className="sm:col-span-2">
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Full Name</span>
                                <span className="font-medium text-sm text-slate-900">
                                    {guest ? `${guest.last_name}, ${guest.first_name}` : '—'}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Date of Birth</span>
                                <span className="font-medium text-slate-800">
                                    {guest?.date_of_birth ? formatDate(guest.date_of_birth) : '—'}
                                </span>
                            </div>

                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Phone Number</span>
                                <span className="font-medium text-slate-800">{guest?.phone || '—'}</span>
                            </div>
                            <div className="sm:col-span-2">
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Email Address</span>
                                <span className="font-medium text-slate-800">{guest?.email || '—'}</span>
                            </div>

                            <div className="sm:col-span-2">
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Home Address</span>
                                <span className="font-medium text-slate-800">
                                    {[guest?.address, guest?.city, guest?.country].filter(Boolean).join(', ') || '—'}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">ID Credentials</span>
                                <span className="font-medium text-slate-800">
                                    {guest?.id_type ? `${guest.id_type.toUpperCase()}: ${guest.id_number || 'On File'}` : 'Government Photo ID Verified'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Accommodation & Stay Details */}
                    <div>
                        <h2 className="border-b border-slate-300 pb-1 font-serif text-sm font-bold uppercase tracking-wider text-[#0f1c2e]">
                            2. Stay & Room Allocation
                        </h2>
                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-3 border border-slate-200 p-3.5">
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Room Number</span>
                                <span className="font-mono text-base font-bold text-slate-900">
                                    {room ? room.room_number : '—'}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Room Category</span>
                                <span className="font-medium text-slate-800">
                                    {room ? room.room_type : '—'}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Check-In Date</span>
                                <span className="font-medium text-slate-800">{formatDate(reservation.check_in_date)}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Check-Out Date</span>
                                <span className="font-medium text-slate-800">{formatDate(reservation.check_out_date)}</span>
                            </div>

                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Total Duration</span>
                                <span className="font-medium text-slate-800">
                                    {reservation.number_of_nights} {reservation.number_of_nights === 1 ? 'Night' : 'Nights'}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Occupants</span>
                                <span className="font-medium text-slate-800">
                                    {reservation.adults} {reservation.adults === 1 ? 'Adult' : 'Adults'}
                                    {reservation.children > 0 && `, ${reservation.children} Child`}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Daily Nightly Rate</span>
                                <span className="font-medium text-slate-800">{formatCurrency(reservation.price_per_night)}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Est. Accommodation Total</span>
                                <span className="font-bold text-slate-900">{formatCurrency(reservation.total_amount)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Special Requests / Preferences */}
                    <div>
                        <h2 className="border-b border-slate-300 pb-1 font-serif text-sm font-bold uppercase tracking-wider text-[#0f1c2e]">
                            3. Guest Preferences & Special Instructions
                        </h2>
                        <div className="mt-2 min-h-[50px] border border-slate-200 bg-slate-50/30 p-3 text-[11px] leading-relaxed">
                            {reservation.special_requests ? (
                                <p className="italic text-slate-700">"{reservation.special_requests}"</p>
                            ) : (
                                <p className="text-slate-400">None specified.</p>
                            )}
                            {reservation.notes && (
                                <p className="mt-1 text-slate-500">
                                    <span className="font-semibold text-slate-600">Front Desk Note:</span> {reservation.notes}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Section 4: Declaration & Terms */}
                    <div className="hotel-document-avoid-break rounded-sm border border-slate-200 bg-slate-50/60 p-3.5 text-[10px] leading-relaxed text-slate-600">
                        <p className="font-semibold uppercase tracking-wider text-slate-800">Hotel Terms & Notice</p>
                        <p className="mt-1">
                            1. Check-out time is 12:00 NN. Late check-out requests are subject to room availability and nominal surcharges.
                        </p>
                        <p>
                            2. I agree that my liability for this bill is not waived and agree to be held personally liable in the event that the indicated person, company, or association fails to pay for any part of or the full amount of these charges.
                        </p>
                        <p>
                            3. Management accepts no liability for cash, jewelry, or valuables left in guest rooms. In-room or front-desk safety deposit boxes are provided for guest security.
                        </p>
                    </div>

                    {/* Section 5: Signature Blocks */}
                    <div className="hotel-document-avoid-break mt-6 grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4">
                        <div className="border-t border-slate-800 pt-2 text-center">
                            <p className="font-medium text-xs text-slate-900">Guest Signature</p>
                            <p className="text-[10px] text-slate-500">I acknowledge and accept the hotel terms and rate conditions.</p>
                            <p className="mt-4 text-[10px] text-slate-400">Date: ________________________</p>
                        </div>
                        <div className="border-t border-slate-800 pt-2 text-center">
                            <p className="font-medium text-xs text-slate-900">Front Desk Agent / Reception</p>
                            <p className="text-[10px] text-slate-500">Identity and booking validated at reception.</p>
                            <p className="mt-4 text-[10px] text-slate-400">Date: ________________________</p>
                        </div>
                    </div>
                </div>
            </DocumentShell>
        </>
    );
}
