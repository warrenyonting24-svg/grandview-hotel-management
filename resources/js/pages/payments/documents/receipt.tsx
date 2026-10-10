import { Head } from '@inertiajs/react';
import React from 'react';
import { DocumentShell, type HotelInfo } from '@/components/document-shell';
import type { Payment } from '@/types';

interface Props {
    payment: Payment;
    receiptNumber: string;
    previousBalance: number;
    remainingBalance: number;
    recordedBy?: string | null;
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

const formatMethod = (method: string): string => {
    switch (method) {
        case 'cash':
            return 'Cash';
        case 'card':
            return 'Credit / Debit Card';
        case 'bank_transfer':
            return 'Bank Transfer / Wire';
        case 'other':
            return 'Other Payment';
        default:
            return method.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase());
    }
};

export default function PaymentReceipt({
    payment,
    receiptNumber,
    previousBalance,
    remainingBalance,
    recordedBy,
    printedAt,
    hotelInfo,
    backUrl,
}: Props) {
    const reservation = payment.reservation;
    const guest = reservation?.guest;
    const room = reservation?.room;

    const isFullyPaid = remainingBalance <= 0;

    return (
        <>
            <Head title={`Payment Receipt — ${payment.payment_number}`} />
            <DocumentShell
                title="OFFICIAL PAYMENT RECEIPT"
                documentType="Official Receipt"
                documentNumber={payment.payment_number}
                hotelInfo={hotelInfo}
                backUrl={backUrl}
                backLabel="Return"
            >
                <div className="space-y-6 text-xs text-slate-800">
                    {/* Official Receipt Header Banner */}
                    <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-3 text-[11px]">
                        <div>
                            <span className="font-semibold text-slate-500 uppercase">Receipt No:</span>{' '}
                            <span className="font-mono font-bold text-slate-900">{payment.payment_number}</span>
                        </div>
                        <div>
                            <span className="font-semibold text-slate-500 uppercase">Transaction Date:</span>{' '}
                            <span className="text-slate-800 font-medium">
                                {formatDate(payment.payment_date)}
                            </span>
                        </div>
                        <div>
                            <span className="font-semibold text-slate-500 uppercase">Printed:</span>{' '}
                            <span className="text-slate-600">
                                {new Date(printedAt).toLocaleString('en-US', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                })}
                            </span>
                        </div>
                    </div>

                    {/* Received From Guest Card */}
                    <div className="rounded-sm border border-slate-200 bg-slate-50/60 p-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">
                                    Received With Thanks From (Guest)
                                </span>
                                <p className="font-serif text-base font-bold text-slate-900">
                                    {guest ? `${guest.first_name} ${guest.last_name}` : 'Front Desk Guest'}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-600">
                                    {[guest?.address, guest?.city, guest?.country].filter(Boolean).join(', ') || 'Address on file'}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    {guest?.email || '—'} {guest?.phone ? `• ${guest.phone}` : ''}
                                </p>
                            </div>

                            <div className="sm:text-right">
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">
                                    Reservation & Room Allocation
                                </span>
                                <p className="font-mono text-sm font-bold text-slate-900">
                                    {reservation?.reservation_number || 'Direct Folio'}
                                </p>
                                <p className="text-[11px] text-slate-700">
                                    {room ? `Room ${room.room_number} &bull; ${room.room_type}` : 'Room Accommodation'}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                    Stay: {formatDate(reservation?.check_in_date)} &mdash; {formatDate(reservation?.check_out_date)}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Settlement & Amount Block */}
                    <div className="border border-slate-200 p-5">
                        <div className="border-b border-slate-200 pb-3">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                Payment Particulars
                            </span>
                            <div className="mt-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                                <div>
                                    <p className="text-[11px] font-medium text-slate-600">Payment Tendered</p>
                                    <p className="font-serif text-3xl font-bold text-[#0f1c2e]">
                                        {formatCurrency(payment.amount)}
                                    </p>
                                </div>
                                <div className="sm:text-right">
                                    <span className="inline-block rounded-xs bg-emerald-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800 border border-emerald-300">
                                        Payment Status: {payment.status?.toUpperCase() || 'PAID'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Payment Details Table */}
                        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Payment Mode</span>
                                <span className="font-medium text-slate-900">{formatMethod(payment.payment_method)}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Reference / Auth No.</span>
                                <span className="font-mono text-slate-800">{payment.reference_number || '—'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">Cashier / Staff</span>
                                <span className="font-medium text-slate-800">{recordedBy || 'Front Desk Staff'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase text-slate-500">System Document ID</span>
                                <span className="font-mono text-[11px] text-slate-600">{receiptNumber}</span>
                            </div>
                        </div>

                        {payment.notes && (
                            <div className="mt-3 rounded-xs bg-slate-50 p-2.5 text-[11px] text-slate-600 border border-slate-200">
                                <span className="font-semibold text-slate-700">Remarks / Transaction Note:</span> {payment.notes}
                            </div>
                        )}
                    </div>

                    {/* Account Balance Reconciliation Box */}
                    <div className="hotel-document-avoid-break rounded-sm border-2 border-slate-800 bg-slate-50/70 p-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center sm:text-left">
                            <div className="border-b sm:border-b-0 sm:border-r border-slate-300 pb-2 sm:pb-0 sm:pr-4">
                                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                    Folio Balance Prior to Payment
                                </span>
                                <span className="font-mono text-base font-medium text-slate-700">
                                    {formatCurrency(previousBalance)}
                                </span>
                            </div>
                            <div className="border-b sm:border-b-0 sm:border-r border-slate-300 pb-2 sm:pb-0 sm:pr-4">
                                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                    Payment Credited
                                </span>
                                <span className="font-mono text-base font-bold text-emerald-700">
                                    -{formatCurrency(payment.amount)}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                    Outstanding Balance Due
                                </span>
                                <span className={`font-mono text-base font-bold ${
                                    isFullyPaid ? 'text-emerald-700' : 'text-rose-700'
                                }`}>
                                    {formatCurrency(remainingBalance)}
                                </span>
                                {isFullyPaid && (
                                    <span className="block text-[10px] font-semibold text-emerald-600 uppercase">
                                        Account Settled in Full
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Receipt Legal Notice & Official Signature */}
                    <div className="hotel-document-avoid-break pt-4 text-[10px] text-slate-500 leading-relaxed border-t border-slate-200">
                        <p>
                            This official payment receipt is issued by Grandview Hotel & Suites as acknowledgment of payment received for guest room and/or incidental hospitality services. Valid without erasure or alteration.
                        </p>

                        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4">
                            <div className="border-t border-slate-800 pt-2 text-center">
                                <p className="font-medium text-xs text-slate-900">Guest Acknowledgment</p>
                                <p className="text-[10px] text-slate-500">Customer Copy Received</p>
                                <p className="mt-4 text-[10px] text-slate-400">Date: ________________________</p>
                            </div>
                            <div className="border-t border-slate-800 pt-2 text-center">
                                <p className="font-medium text-xs text-slate-900">Authorized Front Desk Cashier</p>
                                <p className="text-[10px] text-slate-500">Grandview Hotel & Suites Cashiering Department</p>
                                <p className="mt-4 text-[10px] text-slate-400">Date: ________________________</p>
                            </div>
                        </div>
                    </div>
                </div>
            </DocumentShell>
        </>
    );
}
