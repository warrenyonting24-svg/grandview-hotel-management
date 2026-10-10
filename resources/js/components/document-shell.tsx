import { Link } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';
import React from 'react';
import { Button } from '@/components/ui/button';

export interface HotelInfo {
    name: string;
    tagline?: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    tin: string;
}

interface DocumentShellProps {
    title: string;
    documentType: string;
    documentNumber: string;
    backUrl?: string;
    backLabel?: string;
    hotelInfo: HotelInfo;
    children: React.ReactNode;
}

export function DocumentShell({
    title,
    documentType,
    documentNumber,
    backUrl = '/reservations',
    backLabel = 'Back',
    hotelInfo,
    children,
}: DocumentShellProps) {
    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="min-h-screen bg-slate-100/90 text-slate-900 antialiased print:min-h-0 print:bg-white">
            {/* Screen Action Toolbar - strictly hidden in print */}
            <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm shadow-xs print:hidden">
                <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                        <Button variant="outline" size="sm" asChild>
                            <Link href={backUrl} className="flex items-center gap-1.5 text-xs font-medium">
                                <ArrowLeft className="size-3.5" />
                                {backLabel}
                            </Link>
                        </Button>
                        <div className="h-4 w-px bg-slate-200" />
                        <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{documentType}</span>
                            <span className="mx-1.5 text-slate-300">•</span>
                            <span className="font-mono text-xs font-semibold text-slate-700">{documentNumber}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            onClick={handlePrint}
                            className="bg-[#0f1c2e] hover:bg-[#1a2d47] text-white shadow-xs text-xs font-medium px-4"
                            size="sm"
                        >
                            <Printer className="mr-1.5 size-3.5" />
                            Print Document
                        </Button>
                    </div>
                </div>
            </header>

            {/* Document Content Viewport */}
            <main className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8 print:max-w-none print:p-0">
                <article className="hotel-document-page mx-auto max-w-[210mm] rounded-sm border border-slate-200 bg-white p-8 shadow-md sm:p-12 print:border-none print:shadow-none print:p-0">
                    {/* Official Hotel Document Header */}
                    <div className="border-b-2 border-slate-800 pb-5">
                        <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2.5">
                                    <div className="flex size-9 items-center justify-center rounded-sm bg-[#0f1c2e] text-[#c59a5b] font-serif font-bold text-lg shadow-xs">
                                        G
                                    </div>
                                    <div>
                                        <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#0f1c2e]">
                                            {hotelInfo.name}
                                        </h1>
                                        {hotelInfo.tagline && (
                                            <p className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#c59a5b]">
                                                {hotelInfo.tagline}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="mt-2 text-[11px] text-slate-600 leading-relaxed">
                                    <p>{hotelInfo.address}</p>
                                    <p>
                                        Tel: {hotelInfo.phone} &bull; Email: {hotelInfo.email} &bull; {hotelInfo.website}
                                    </p>
                                    <p className="font-mono text-[10px] text-slate-500">{hotelInfo.tin}</p>
                                </div>
                            </div>

                            <div className="text-left sm:text-right">
                                <span className="inline-block rounded-xs bg-[#0f1c2e] px-2.5 py-1 text-[11px] font-bold tracking-[0.15em] uppercase text-white">
                                    {title}
                                </span>
                                <div className="mt-1.5 font-mono text-xs font-semibold text-slate-800">
                                    {documentNumber}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Document Body */}
                    <div className="pt-6">
                        {children}
                    </div>

                    {/* Official Document Footer */}
                    <footer className="mt-10 border-t border-slate-200 pt-4 text-center text-[10px] text-slate-400 print:mt-8">
                        <p>
                            {hotelInfo.name} &bull; Official Front Desk Document &bull; This document is computer-generated and verified.
                        </p>
                    </footer>
                </article>
            </main>
        </div>
    );
}
