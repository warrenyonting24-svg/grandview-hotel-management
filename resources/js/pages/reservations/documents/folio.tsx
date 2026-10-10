import { Head } from '@inertiajs/react';
import React from 'react';
import { DocumentShell, type HotelInfo } from '@/components/document-shell';
import type { Reservation, FolioCharge } from '@/types/reservations';
import type { Payment } from '@/types';

interface Props {
    reservation: Reservation;
    invoiceNumber: string;
    folioNumber: string;
    documentDate: string;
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
    if (val === null || val === undefined) return '₱0.00';
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return `₱${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatCategory = (cat: string): string => {
    return cat.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase());
};

const formatMethod = (method: string): string => {
    switch (method) {
        case 'cash':
            return 'Cash';
        case 'card':
            return 'Card';
        case 'bank_transfer':
            return 'Bank Transfer';
        case 'other':
            return 'Other';
        default:
            return method.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase());
    }
};

export default function GuestFolioInvoice({
    reservation,
    invoiceNumber,
    folioNumber,
    documentDate,
    printedAt,
    hotelInfo,
    backUrl,
}: Props) {
    const guest = reservation.guest;
    const room = reservation.room;
    const charges = (reservation.charges || []) as FolioCharge[];
    const payments = (reservation.payments || []) as Payment[];

    const isSettled = Number(reservation.remaining_balance ?? 0) <= 0;
    const isCheckedOut = reservation.status === 'checked_out';

    return (
        <>
            <Head title={`Guest Folio & Invoice — ${invoiceNumber}`} />
            <DocumentShell
                title="GUEST FOLIO & TAX INVOICE"
                documentType="Folio & Tax Invoice"
                documentNumber={invoiceNumber}
                hotelInfo={hotelInfo}
                backUrl={backUrl}
                backLabel="Return"
            >
                <div className="space-y-6 text-xs text-slate-800">
                    {/* Header Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border border-slate-200 bg-slate-50/60 p-4">
                        <div>
                            <span className="block text-[10px] font-semibold uppercase text-slate-500">Invoice / Folio No.</span>
                            <span className="font-mono text-sm font-bold text-slate-900">{invoiceNumber}</span>
                            <span className="block font-mono text-[10px] text-slate-500">Ref: {folioNumber}</span>
                        </div>
                        <div>
                            <span className="block text-[10px] font-semibold uppercase text-slate-500">Date Issued</span>
                            <span className="font-medium text-slate-800">{formatDate(documentDate)}</span>
                            <span className="block text-[10px] text-slate-400">
                                {new Date(printedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                        <div>
                            <span className="block text-[10px] font-semibold uppercase text-slate-500">Reservation Ref</span>
                            <span className="font-mono font-bold text-slate-900">{reservation.reservation_number}</span>
                            <span className="block text-[10px] text-slate-500">Room {room?.room_number || '—'}</span>
                        </div>
                        <div>
                            <span className="block text-[10px] font-semibold uppercase text-slate-500">Folio Account Status</span>
                            <span className={`inline-block mt-0.5 rounded-xs px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                isSettled
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}>
                                {isCheckedOut && isSettled
                                    ? 'Checked Out (Settled)'
                                    : isSettled
                                    ? 'Settled in Full'
                                    : 'Balance Due'}
                            </span>
                        </div>
                    </div>

                    {/* Guest & Stay Context */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-4">
                        <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Billed To (Guest)</p>
                            <p className="font-serif text-base font-bold text-slate-900">
                                {guest ? `${guest.first_name} ${guest.last_name}` : '—'}
                            </p>
                            <div className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                                {[guest?.address, guest?.city, guest?.country].filter(Boolean).length > 0 ? (
                                    <p>{[guest?.address, guest?.city, guest?.country].filter(Boolean).join(', ')}</p>
                                ) : (
                                    <p className="text-slate-400">Address on file</p>
                                )}
                                <p>Email: {guest?.email || '—'} &bull; Phone: {guest?.phone || '—'}</p>
                            </div>
                        </div>

                        <div className="sm:text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Stay Itinerary</p>
                            <p className="font-medium text-slate-800 text-[11px]">
                                <span className="font-semibold text-slate-900">{formatDate(reservation.check_in_date)}</span> to{' '}
                                <span className="font-semibold text-slate-900">{formatDate(reservation.check_out_date)}</span>
                            </p>
                            <p className="text-[11px] text-slate-600">
                                {reservation.number_of_nights} {reservation.number_of_nights === 1 ? 'Night' : 'Nights'} &bull; {room ? `${room.room_type} (Room ${room.room_number})` : '—'}
                            </p>
                            <p className="text-[10px] text-slate-500">
                                {reservation.adults} Adults{reservation.children > 0 ? `, ${reservation.children} Children` : ''}
                            </p>
                        </div>
                    </div>

                    {/* Section 1: Itemized Charges Ledger */}
                    <div>
                        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-1.5">
                            <h2 className="font-serif text-sm font-bold uppercase tracking-wider text-[#0f1c2e]">
                                Itemized Charges
                            </h2>
                            <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                                All amounts in Philippine Peso (PHP)
                            </span>
                        </div>

                        <table className="mt-2 w-full border-collapse text-left text-xs">
                            <thead>
                                <tr className="border-b border-slate-300 bg-slate-100/70 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                                    <th className="py-2 px-2.5">Date</th>
                                    <th className="py-2 px-2.5">Category</th>
                                    <th className="py-2 px-2.5">Description</th>
                                    <th className="py-2 px-2.5 text-center">Qty</th>
                                    <th className="py-2 px-2.5 text-right">Unit Price</th>
                                    <th className="py-2 px-2.5 text-right">Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {charges.length > 0 ? (
                                    charges.map((charge) => (
                                        <tr key={charge.id} className="hover:bg-slate-50/50">
                                            <td className="py-2 px-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                                {formatDate(charge.charge_date)}
                                            </td>
                                            <td className="py-2 px-2.5 font-medium text-slate-700">
                                                {formatCategory(charge.charge_category)}
                                            </td>
                                            <td className="py-2 px-2.5 text-slate-900">
                                                {charge.description}
                                                {charge.notes && (
                                                    <span className="block text-[10px] text-slate-500 italic">
                                                        Note: {charge.notes}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2 px-2.5 text-center font-mono text-slate-800">
                                                {charge.quantity}
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-mono text-slate-800">
                                                {formatCurrency(charge.unit_price)}
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-mono font-semibold text-slate-900">
                                                {formatCurrency(charge.total_amount)}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="py-4 text-center text-slate-400 italic">
                                            No charges recorded for this folio.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Section 2: Payments & Credits Ledger */}
                    <div className="hotel-document-avoid-break">
                        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-1.5">
                            <h2 className="font-serif text-sm font-bold uppercase tracking-wider text-[#0f1c2e]">
                                Payments & Credits Applied
                            </h2>
                            <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                                Official Payment Records
                            </span>
                        </div>

                        <table className="mt-2 w-full border-collapse text-left text-xs">
                            <thead>
                                <tr className="border-b border-slate-300 bg-slate-100/70 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                                    <th className="py-2 px-2.5">Payment Date</th>
                                    <th className="py-2 px-2.5">Receipt #</th>
                                    <th className="py-2 px-2.5">Payment Method</th>
                                    <th className="py-2 px-2.5">Transaction Ref / Notes</th>
                                    <th className="py-2 px-2.5 text-right">Amount Paid</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {payments.length > 0 ? (
                                    payments.map((payment) => (
                                        <tr key={payment.id} className="hover:bg-slate-50/50">
                                            <td className="py-2 px-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                                {formatDate(payment.payment_date)}
                                            </td>
                                            <td className="py-2 px-2.5 font-mono font-medium text-slate-900">
                                                {payment.payment_number}
                                            </td>
                                            <td className="py-2 px-2.5 text-slate-700">
                                                {formatMethod(payment.payment_method)}
                                            </td>
                                            <td className="py-2 px-2.5 text-slate-600 text-[11px]">
                                                {payment.reference_number ? `Ref: ${payment.reference_number}` : ''}
                                                {payment.notes && (
                                                    <span className="block text-[10px] text-slate-500 italic">
                                                        {payment.notes}
                                                    </span>
                                                )}
                                                {!payment.reference_number && !payment.notes && '—'}
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-mono font-semibold text-emerald-700">
                                                -{formatCurrency(payment.amount)}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="py-4 text-center text-slate-400 italic">
                                            No payments recorded for this folio.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Section 3: Financial Settlement Summary Strip */}
                    <div className="hotel-document-avoid-break mt-6 flex justify-end">
                        <div className="w-full sm:w-80 rounded-sm border border-slate-300 bg-slate-50/80 p-4 text-xs space-y-2">
                            <div className="flex justify-between text-slate-600">
                                <span>Room Accommodation Charges:</span>
                                <span className="font-mono font-medium text-slate-900">
                                    {formatCurrency(reservation.room_charges)}
                                </span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                                <span>Incidental & Other Charges:</span>
                                <span className="font-mono font-medium text-slate-900">
                                    {formatCurrency(reservation.additional_charges)}
                                </span>
                            </div>
                            <div className="flex justify-between border-t border-slate-300 pt-2 font-bold text-slate-900">
                                <span>Total Folio Charges:</span>
                                <span className="font-mono text-sm">
                                    {formatCurrency(reservation.total_charges)}
                                </span>
                            </div>
                            <div className="flex justify-between text-emerald-700 font-medium">
                                <span>Total Payments Applied:</span>
                                <span className="font-mono font-bold">
                                    -{formatCurrency(reservation.total_paid)}
                                </span>
                            </div>
                            <div className="flex justify-between border-t-2 border-slate-800 pt-2 font-serif text-base font-bold text-[#0f1c2e]">
                                <span>Balance Due:</span>
                                <span className={`font-mono ${isSettled ? 'text-emerald-700' : 'text-rose-700'}`}>
                                    {formatCurrency(reservation.remaining_balance)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Settlement Notes & Acknowledgment Signatures */}
                    <div className="hotel-document-avoid-break mt-8 pt-4 border-t border-slate-200">
                        <div className="text-[10px] text-slate-500 leading-relaxed">
                            <p>
                                <strong>Payment Terms:</strong> All charges are payable upon presentation or prior to departure. In the event of corporate billing, settlement is due within agreed credit terms. For billing inquiries, please contact our Accounting & Finance department at {hotelInfo.phone} or {hotelInfo.email}.
                            </p>
                        </div>

                        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4">
                            <div className="border-t border-slate-800 pt-2 text-center">
                                <p className="font-medium text-xs text-slate-900">Guest Acknowledgment</p>
                                <p className="text-[10px] text-slate-500">I certify that the above charges are correct and agreed.</p>
                                <p className="mt-4 text-[10px] text-slate-400">Date: ________________________</p>
                            </div>
                            <div className="border-t border-slate-800 pt-2 text-center">
                                <p className="font-medium text-xs text-slate-900">Authorized Hotel Cashier / Reception</p>
                                <p className="text-[10px] text-slate-500">Front Desk Accounts & Settlement Office</p>
                                <p className="mt-4 text-[10px] text-slate-400">Date: ________________________</p>
                            </div>
                        </div>
                    </div>
                </div>
            </DocumentShell>
        </>
    );
}
