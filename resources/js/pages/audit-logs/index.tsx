import { Head, router } from '@inertiajs/react';
import {
    Activity,
    AlertCircle,
    Calendar,
    Check,
    CheckCircle2,
    ChevronDown,
    Clock,
    Copy,
    CreditCard,
    Eye,
    Filter,
    HelpCircle,
    Info,
    Laptop,
    MoreHorizontal,
    RotateCcw,
    Search,
    Shield,
    Terminal,
    User as UserIcon,
    X,
} from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { PageShell } from '@/components/page-shell';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    getAffectedRecord,
    getFormattedRole,
    getHumanAction,
    getHumanDescription,
    getResultInfo,
} from '@/lib/audit-format';
import { formatDate } from '@/lib/format';
import type {
    ActionOption,
    AuditLog,
    AuditLogFilters,
    BreadcrumbItem,
    CategoryOption,
} from '@/types';

type Props = {
    logs: {
        data: AuditLog[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    filters: AuditLogFilters;
    actions: string[];
    action_options?: ActionOption[];
    categories?: CategoryOption[];
    users: Array<{ id: number; name: string; role?: string; role_label?: string }>;
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'System Activity History', href: '/audit-logs' },
];

export default function AuditLogsPage({
    logs,
    filters,
    actions = [],
    action_options = [],
    categories = [],
    users = [],
}: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [category, setCategory] = useState(filters.category || 'all');
    const [result, setResult] = useState(filters.result || 'all');
    const [action, setAction] = useState(filters.action || 'all');
    const [userId, setUserId] = useState(filters.user_id || 'all');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [copiedLogId, setCopiedLogId] = useState<number | null>(null);

    function copyActivityReference(logId: number, reference: string) {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(reference).catch(() => {});
        }
        setCopiedLogId(logId);
        window.setTimeout(() => {
            setCopiedLogId((prev) => (prev === logId ? null : prev));
        }, 1800);
    }
    const [endDate, setEndDate] = useState(filters.end_date || '');

    const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
    const [showDiagnostics, setShowDiagnostics] = useState(false);

    const hasActiveFilters = Boolean(
        search ||
        (category && category !== 'all') ||
        (result && result !== 'all') ||
        (action && action !== 'all') ||
        (userId && userId !== 'all') ||
        startDate ||
        endDate
    );

    const applyFilters = () => {
        router.get(
            '/audit-logs',
            {
                search: search || undefined,
                category: category === 'all' ? undefined : category,
                result: result === 'all' ? undefined : result,
                action: action === 'all' ? undefined : action,
                user_id: userId === 'all' ? undefined : userId,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
            }
        );
    };

    const resetFilters = () => {
        setSearch('');
        setCategory('all');
        setResult('all');
        setAction('all');
        setUserId('all');
        setStartDate('');
        setEndDate('');
        router.get('/audit-logs', {}, { preserveState: true });
    };

    const renderResultBadge = (log: AuditLog) => {
        const { status, label } = getResultInfo(log);

        switch (status) {
            case 'success':
                return (
                    <Badge className="border border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300 font-medium gap-1 text-[11px] px-2 py-0.5">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        {label}
                    </Badge>
                );
            case 'failed':
                return (
                    <Badge className="border border-rose-600/25 bg-rose-500/10 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300 font-medium gap-1 text-[11px] px-2 py-0.5">
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        {label}
                    </Badge>
                );
            case 'pending':
                return (
                    <Badge className="border border-amber-600/25 bg-amber-500/10 text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300 font-medium gap-1 text-[11px] px-2 py-0.5">
                        <Clock className="h-3 w-3 shrink-0" />
                        {label}
                    </Badge>
                );
            default:
                return (
                    <Badge variant="outline" className="border-border text-foreground font-medium gap-1 text-[11px] px-2 py-0.5">
                        <Info className="h-3 w-3 shrink-0" />
                        {label}
                    </Badge>
                );
        }
    };

    const getInitials = (name?: string) => {
        if (!name) return 'SYS';
        return name
            .split(' ')
            .map((n) => n[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();
    };

    return (
        <>
            <Head title="System Activity History - Grandview Hotel & Suites" />

            <PageShell className="space-y-6">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        title="System Activity History"
                        description="Plain-language activity log of hotel operations, guest reservations, payment verifications, and staff administrative actions."
                    />
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground shadow-2xs">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            Authoritative Audit Trail
                        </span>
                    </div>
                </div>

                {/* Practical Filter Controls */}
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                    <div className="flex flex-col gap-4">
                        {/* Top Filter Row: Search, Category, Result, Staff */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {/* Search */}
                            <div>
                                <Label htmlFor="search" className="text-xs font-semibold text-muted-foreground">
                                    Search Activity or Reference
                                </Label>
                                <div className="relative mt-1">
                                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="search"
                                        type="text"
                                        placeholder="e.g. PAY-00125, reservation, guest..."
                                        className="pl-9 text-sm border-input bg-background text-foreground placeholder:text-muted-foreground"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => setSearch('')}
                                            className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Category Filter */}
                            <div>
                                <Label className="text-xs font-semibold text-muted-foreground">
                                    Activity Category
                                </Label>
                                <div className="mt-1">
                                    <Select value={category} onValueChange={setCategory}>
                                        <SelectTrigger className="text-sm border-input bg-background text-foreground w-full">
                                            <SelectValue placeholder="All Categories" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Categories</SelectItem>
                                            {categories.length > 0 ? (
                                                categories.map((cat) => (
                                                    <SelectItem key={cat.value} value={cat.value}>
                                                        {cat.label}
                                                    </SelectItem>
                                                ))
                                            ) : (
                                                <>
                                                    <SelectItem value="reservations">Reservations & Front Desk</SelectItem>
                                                    <SelectItem value="payments">Payments & Finance</SelectItem>
                                                    <SelectItem value="staff_security">Staff, Roles & Security</SelectItem>
                                                    <SelectItem value="rooms">Room Operations</SelectItem>
                                                    <SelectItem value="operations">System & Operations</SelectItem>
                                                </>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Result Outcome Filter */}
                            <div>
                                <Label className="text-xs font-semibold text-muted-foreground">
                                    Result / Outcome
                                </Label>
                                <div className="mt-1">
                                    <Select value={result} onValueChange={setResult}>
                                        <SelectTrigger className="text-sm border-input bg-background text-foreground w-full">
                                            <SelectValue placeholder="All Results" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Results</SelectItem>
                                            <SelectItem value="success">Success</SelectItem>
                                            <SelectItem value="failed">Failed / Flagged</SelectItem>
                                            <SelectItem value="pending">Pending Review</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Staff Member Filter */}
                            <div>
                                <Label className="text-xs font-semibold text-muted-foreground">
                                    Staff Member / Actor
                                </Label>
                                <div className="mt-1">
                                    <Select value={userId} onValueChange={setUserId}>
                                        <SelectTrigger className="text-sm border-input bg-background text-foreground w-full">
                                            <SelectValue placeholder="All Staff Members" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Staff Members</SelectItem>
                                            {users.map((u) => (
                                                <SelectItem key={u.id} value={String(u.id)}>
                                                    {u.name} ({u.role_label || getFormattedRole(u.role)})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>

                        {/* Bottom Row: Date Range & Action Buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
                            <div className="flex flex-wrap items-center gap-2.5 text-xs">
                                <span className="font-semibold text-muted-foreground flex items-center gap-1.5">
                                    <Calendar className="h-3.5 w-3.5 text-[#8C6D27] dark:text-[#D8B56D]" /> Date Range:
                                </span>
                                <div className="flex items-center gap-2">
                                    <Input
                                        type="date"
                                        aria-label="Start date"
                                        className="h-8 text-xs w-36 border-input bg-background text-foreground"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                    />
                                    <span className="text-muted-foreground">to</span>
                                    <Input
                                        type="date"
                                        aria-label="End date"
                                        className="h-8 text-xs w-36 border-input bg-background text-foreground"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                {hasActiveFilters && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={resetFilters}
                                        className="h-8 text-xs text-muted-foreground hover:text-foreground hover:bg-muted"
                                    >
                                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                        Reset Filters
                                    </Button>
                                )}
                                <Button
                                    variant="default"
                                    size="sm"
                                    onClick={applyFilters}
                                    className="h-8 text-xs bg-brand-burgundy text-white hover:bg-brand-burgundy/90 shadow-2xs"
                                >
                                    <Filter className="mr-1.5 h-3.5 w-3.5" />
                                    Filter History
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Activity History Table */}
                <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
                    <div className="hidden md:block">
                        <table className="w-full text-left text-xs text-foreground">
                            <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-[#8C6D27] dark:text-[#D8B56D]">
                                <tr>
                                    <th scope="col" className="px-3 py-3 whitespace-nowrap">Date &amp; Time</th>
                                    <th scope="col" className="px-3 py-3">User</th>
                                    <th scope="col" className="px-3 py-3">Activity</th>
                                    <th scope="col" className="px-3 py-3">Related Record</th>
                                    <th scope="col" className="px-3 py-3 whitespace-nowrap">Status</th>
                                    <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {logs.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-16 text-center">
                                            <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                                                <div className="rounded-full bg-muted/60 p-4 text-muted-foreground border border-border">
                                                    <Activity className="h-7 w-7 text-muted-foreground" />
                                                </div>
                                                <h3 className="mt-3 text-base font-serif font-semibold text-foreground">
                                                    No activity records found
                                                </h3>
                                                <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                                                    {hasActiveFilters
                                                        ? 'No logged events match the selected filters. Try widening your date range or clearing specific filter criteria.'
                                                        : 'Historical audit events will appear here as hotel staff and guests perform operations in the system.'}
                                                </p>
                                                {hasActiveFilters && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={resetFilters}
                                                        className="mt-4 border-border text-foreground hover:bg-muted text-xs"
                                                    >
                                                        Clear All Filters
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    logs.data.map((log) => {
                                        const humanAction = getHumanAction(log);
                                        const description = getHumanDescription(log);
                                        const affectedRecord = getAffectedRecord(log);
                                        const referenceValue = affectedRecord.reference || `LOG-${log.id}`;

                                        return (
                                            <tr
                                                key={log.id}
                                                className="transition-colors hover:bg-muted/40 cursor-pointer"
                                                onClick={() => {
                                                    setSelectedLog(log);
                                                    setShowDiagnostics(false);
                                                }}
                                            >
                                                {/* Date & Time */}
                                                <td className="px-3 py-3 whitespace-nowrap text-xs align-middle">
                                                    <div className="font-medium text-foreground">
                                                        {formatDate(log.created_at)}
                                                    </div>
                                                    <div className="text-[11px] text-muted-foreground mt-0.5">
                                                        {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </td>

                                                {/* User */}
                                                <td className="px-3 py-3 align-middle">
                                                    {log.user ? (
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <Avatar className="hidden 2xl:flex h-7 w-7 shrink-0 border border-border/80">
                                                                <AvatarFallback className="bg-brand-burgundy/10 text-brand-burgundy dark:bg-brand-burgundy/20 dark:text-rose-300 font-semibold text-[11px]">
                                                                    {getInitials(log.user.name)}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <div className="min-w-0 max-w-[140px] 2xl:max-w-[190px]">
                                                                <div className="font-medium text-foreground text-xs truncate">
                                                                    {log.user.name}
                                                                </div>
                                                                <div className="text-[11px] text-muted-foreground truncate">
                                                                    {log.user.role_label || getFormattedRole(log.user.role)}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <div className="hidden 2xl:flex size-7 shrink-0 rounded-full bg-muted items-center justify-center text-muted-foreground">
                                                                <Activity className="size-3.5" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <span className="text-xs font-medium text-foreground block truncate">System Routine</span>
                                                                <div className="text-[11px] text-muted-foreground truncate">Automated</div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Activity */}
                                                <td className="px-3 py-3 align-middle">
                                                    <div className="flex flex-col gap-0.5 min-w-0 max-w-[210px] 2xl:max-w-md">
                                                        <div className="font-semibold text-xs text-foreground truncate" title={humanAction}>
                                                            {humanAction}
                                                        </div>
                                                        <p className="text-[11px] text-muted-foreground truncate" title={description}>
                                                            {description}
                                                        </p>
                                                    </div>
                                                </td>

                                                {/* Related Record */}
                                                <td className="px-3 py-3 align-middle">
                                                    <div className="inline-flex max-w-[165px] 2xl:max-w-[210px] items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 px-2 py-1 text-xs">
                                                        <span className="font-medium text-foreground shrink-0">
                                                            {affectedRecord.type}
                                                        </span>
                                                        {affectedRecord.reference && (
                                                            <>
                                                                <span className="text-muted-foreground/50 shrink-0">•</span>
                                                                <span className="font-semibold text-brand-burgundy dark:text-[#C8A96B] truncate" title={affectedRecord.reference}>
                                                                    {affectedRecord.reference}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Status */}
                                                <td className="px-3 py-3 whitespace-nowrap align-middle">
                                                    {renderResultBadge(log)}
                                                </td>

                                                {/* Actions */}
                                                <td
                                                    className="px-3 py-3 text-right whitespace-nowrap align-middle"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <div className="inline-flex items-center justify-end gap-1">
                                                        <Button
                                                            variant="outline"
                                                            size="icon"
                                                            onClick={() => {
                                                                setSelectedLog(log);
                                                                setShowDiagnostics(false);
                                                            }}
                                                            className="size-8 hover:bg-muted/60"
                                                            aria-label={`View activity details ${log.id}`}
                                                            title="View Details"
                                                        >
                                                            <Eye className="size-3.5 text-muted-foreground" />
                                                        </Button>

                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8 text-muted-foreground hover:text-foreground"
                                                                    aria-label={`Actions for activity ${log.id}`}
                                                                >
                                                                    <MoreHorizontal className="size-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end" className="w-52">
                                                                <DropdownMenuItem
                                                                    onClick={() => {
                                                                        setSelectedLog(log);
                                                                        setShowDiagnostics(false);
                                                                    }}
                                                                    className="gap-2 text-xs"
                                                                >
                                                                    <Eye className="size-3.5" />
                                                                    View Details
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    onClick={() => copyActivityReference(log.id, referenceValue)}
                                                                    className="gap-2 text-xs"
                                                                >
                                                                    {copiedLogId === log.id ? (
                                                                        <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                                    ) : (
                                                                        <Copy className="size-3.5" />
                                                                    )}
                                                                    {copiedLogId === log.id
                                                                        ? 'Copied Reference'
                                                                        : `Copy Reference (${referenceValue})`}
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Responsive Mobile Cards (< 768px) */}
                    <div className="grid gap-3 p-3 md:hidden">
                        {logs.data.length === 0 ? (
                            <div className="py-10 text-center text-xs text-muted-foreground">
                                No activity records found.
                            </div>
                        ) : (
                            logs.data.map((log) => {
                                const humanAction = getHumanAction(log);
                                const description = getHumanDescription(log);
                                const affectedRecord = getAffectedRecord(log);

                                return (
                                    <article
                                        key={log.id}
                                        className="rounded-xl border border-border/80 bg-background/40 p-3.5 space-y-2.5"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="font-semibold text-xs text-foreground truncate">
                                                    {humanAction}
                                                </div>
                                                <div className="text-[11px] text-muted-foreground mt-0.5">
                                                    {formatDate(log.created_at)} ·{' '}
                                                    {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </div>
                                            </div>
                                            {renderResultBadge(log)}
                                        </div>
                                        <p className="text-xs text-muted-foreground line-clamp-2">
                                            {description}
                                        </p>
                                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs">
                                            <span className="text-muted-foreground truncate">
                                                {log.user ? log.user.name : 'System Routine'} · {affectedRecord.type}
                                                {affectedRecord.reference ? ` (${affectedRecord.reference})` : ''}
                                            </span>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-7 px-2.5 text-xs shrink-0"
                                                onClick={() => {
                                                    setSelectedLog(log);
                                                    setShowDiagnostics(false);
                                                }}
                                            >
                                                <Eye className="size-3 mr-1" />
                                                Details
                                            </Button>
                                        </div>
                                    </article>
                                );
                            })
                        )}
                    </div>

                    {/* Pagination */}
                    {logs.last_page > 1 && (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-border px-5 py-3.5">
                            <div className="text-xs text-muted-foreground">
                                Showing {logs.data.length} of {logs.total} activities recorded
                            </div>
                            <div className="flex items-center gap-1">
                                {logs.links.map((link, idx) => (
                                    <Button
                                        key={idx}
                                        variant={link.active ? 'default' : 'outline'}
                                        size="sm"
                                        disabled={!link.url}
                                        onClick={() => link.url && router.visit(link.url, { preserveState: true })}
                                        className={`h-8 px-3 text-xs ${
                                            link.active
                                                ? 'bg-brand-burgundy text-white hover:bg-brand-burgundy/90'
                                                : 'border-border text-foreground hover:bg-muted'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Human-Readable Activity Detail Dialog */}
                <Dialog
                    open={!!selectedLog}
                    onOpenChange={(open) => !open && setSelectedLog(null)}
                >
                    <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto border-border bg-card text-foreground p-6">
                        {selectedLog && (
                            <>
                                <DialogHeader className="border-b border-border pb-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-2">
                                            <div className="flex size-9 items-center justify-center rounded-xl bg-brand-burgundy/10 text-brand-burgundy dark:bg-brand-burgundy/20 dark:text-rose-300">
                                                <Activity className="size-5" />
                                            </div>
                                            <div>
                                                <DialogTitle className="font-serif text-lg font-semibold text-foreground">
                                                    {getHumanAction(selectedLog)}
                                                </DialogTitle>
                                                <DialogDescription className="text-xs text-muted-foreground">
                                                    Recorded on {formatDate(selectedLog.created_at)} at {new Date(selectedLog.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                                </DialogDescription>
                                            </div>
                                        </div>
                                        <div>
                                            {renderResultBadge(selectedLog)}
                                        </div>
                                    </div>
                                </DialogHeader>

                                <div className="space-y-5 py-3 text-sm">
                                    {/* Actor & Affected Record Cards */}
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {/* Actor Card */}
                                        <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-1">
                                            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                <UserIcon className="size-3.5 text-[#8C6D27] dark:text-[#D8B56D]" />
                                                Staff Member (Actor)
                                            </div>
                                            {selectedLog.user ? (
                                                <div className="pt-1 flex items-center gap-2.5">
                                                    <Avatar className="h-9 w-9 border border-border">
                                                        <AvatarFallback className="bg-brand-burgundy/10 text-brand-burgundy dark:bg-brand-burgundy/20 dark:text-rose-300 font-bold text-xs">
                                                            {getInitials(selectedLog.user.name)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div>
                                                        <div className="font-medium text-foreground text-xs">
                                                            {selectedLog.user.name}
                                                        </div>
                                                        <div className="text-[11px] text-muted-foreground">
                                                            {selectedLog.user.role_label || getFormattedRole(selectedLog.user.role)} • {selectedLog.user.email}
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="pt-1 text-xs text-muted-foreground">
                                                    System Automated Routine (No staff login associated)
                                                </div>
                                            )}
                                        </div>

                                        {/* Affected Record Card */}
                                        <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-1">
                                            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                <CreditCard className="size-3.5 text-[#8C6D27] dark:text-[#D8B56D]" />
                                                Affected Hotel Record
                                            </div>
                                            <div className="pt-1">
                                                <div className="font-medium text-foreground text-xs">
                                                    {getAffectedRecord(selectedLog).label}
                                                </div>
                                                <div className="text-[11px] text-muted-foreground mt-0.5">
                                                    Category: {selectedLog.category_label || 'Hotel Operations'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Plain Language Activity Narrative */}
                                    <div className="rounded-xl border border-border/80 bg-background/50 p-4">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                            Activity Summary
                                        </span>
                                        <p className="mt-1.5 text-xs text-foreground leading-relaxed">
                                            {getHumanDescription(selectedLog)}
                                        </p>
                                    </div>

                                    {/* Formatted Changes (Readable Before & After) */}
                                    {selectedLog.formatted_changes && selectedLog.formatted_changes.length > 0 ? (
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-semibold uppercase tracking-wider text-[#8C6D27] dark:text-[#D8B56D]">
                                                    Modified Record Values ({selectedLog.formatted_changes.length} {selectedLog.formatted_changes.length === 1 ? 'attribute' : 'attributes'} changed)
                                                </span>
                                            </div>

                                            <div className="rounded-xl border border-border bg-card overflow-hidden">
                                                <table className="w-full text-left text-xs">
                                                    <thead className="bg-muted/40 border-b border-border text-[11px] font-medium text-muted-foreground">
                                                        <tr>
                                                            <th className="px-3.5 py-2.5">Attribute</th>
                                                            <th className="px-3.5 py-2.5">Previous Value</th>
                                                            <th className="px-3.5 py-2.5">Updated Value</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-border/60">
                                                        {selectedLog.formatted_changes.map((change, index) => (
                                                            <tr key={index} className="hover:bg-muted/20">
                                                                <td className="px-3.5 py-2.5 font-medium text-foreground align-top">
                                                                    {change.label}
                                                                </td>
                                                                <td className="px-3.5 py-2.5 text-rose-700 dark:text-rose-300 align-top">
                                                                    <span className="inline-block rounded border border-rose-500/20 bg-rose-500/10 px-2 py-0.5">
                                                                        {change.old}
                                                                    </span>
                                                                </td>
                                                                <td className="px-3.5 py-2.5 text-emerald-700 dark:text-emerald-300 align-top">
                                                                    <span className="inline-block rounded border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5">
                                                                        {change.new}
                                                                    </span>
                                                                    {change.type === 'permissions' && (
                                                                        <div className="mt-1.5 space-y-1">
                                                                            {change.added && change.added.length > 0 && (
                                                                                <div className="flex flex-wrap gap-1">
                                                                                    {change.added.map((perm, pIdx) => (
                                                                                        <span
                                                                                            key={pIdx}
                                                                                            className="inline-flex items-center rounded-xs bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300 font-mono"
                                                                                        >
                                                                                            + {perm}
                                                                                        </span>
                                                                                    ))}
                                                                                </div>
                                                                            )}
                                                                            {change.removed && change.removed.length > 0 && (
                                                                                <div className="flex flex-wrap gap-1">
                                                                                    {change.removed.map((perm, pIdx) => (
                                                                                        <span
                                                                                            key={pIdx}
                                                                                            className="inline-flex items-center rounded-xs bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-700 dark:text-rose-300 font-mono"
                                                                                        >
                                                                                            - {perm}
                                                                                        </span>
                                                                                    ))}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="rounded-xl border border-dashed border-border p-3.5 text-center text-xs text-muted-foreground">
                                            No record fields were modified during this event.
                                        </div>
                                    )}

                                    {/* Additional Operational Metadata */}
                                    {selectedLog.formatted_metadata && selectedLog.formatted_metadata.length > 0 && (
                                        <div className="space-y-2">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                Additional Activity Context
                                            </span>
                                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 rounded-xl border border-border bg-muted/20 p-3 text-xs">
                                                {selectedLog.formatted_metadata.map((item, idx) => (
                                                    <div key={idx} className="flex flex-col">
                                                        <span className="text-[11px] font-medium text-muted-foreground">
                                                            {item.label}:
                                                        </span>
                                                        <span className="font-semibold text-foreground mt-0.5">
                                                            {item.value}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Authorized Troubleshooting Diagnostics (Collapsed by default) */}
                                    <Collapsible
                                        open={showDiagnostics}
                                        onOpenChange={setShowDiagnostics}
                                        className="rounded-xl border border-border bg-muted/15"
                                    >
                                        <CollapsibleTrigger asChild>
                                            <button
                                                type="button"
                                                className="flex w-full items-center justify-between p-3 text-xs text-muted-foreground hover:text-foreground transition-colors"
                                            >
                                                <div className="flex items-center gap-1.5 font-medium">
                                                    <Terminal className="size-3.5 text-[#8C6D27] dark:text-[#D8B56D]" />
                                                    <span>Technical Diagnostics & Network Details (For IT Support)</span>
                                                </div>
                                                <ChevronDown
                                                    className={`size-3.5 transition-transform duration-200 ${
                                                        showDiagnostics ? 'rotate-180' : ''
                                                    }`}
                                                />
                                            </button>
                                        </CollapsibleTrigger>
                                        <CollapsibleContent className="border-t border-border/70 p-3 text-xs space-y-2">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono text-muted-foreground">
                                                <div>
                                                    <span className="text-foreground font-semibold">Audit Event ID:</span> #{selectedLog.id}
                                                </div>
                                                <div>
                                                    <span className="text-foreground font-semibold">Internal Event Code:</span> {selectedLog.action}
                                                </div>
                                                <div>
                                                    <span className="text-foreground font-semibold">IP Address:</span> {selectedLog.ip_address || 'Not Recorded'}
                                                </div>
                                                <div>
                                                    <span className="text-foreground font-semibold">Auditable Entity:</span> {selectedLog.auditable_type ? `${selectedLog.auditable_type.split('\\').pop()} (#${selectedLog.auditable_id})` : 'System Event'}
                                                </div>
                                            </div>
                                            {selectedLog.user_agent && (
                                                <div className="text-[11px] text-muted-foreground pt-1 border-t border-border/40">
                                                    <span className="text-foreground font-semibold">Browser / Client:</span> {selectedLog.user_agent}
                                                </div>
                                            )}
                                        </CollapsibleContent>
                                    </Collapsible>
                                </div>

                                <DialogFooter className="border-t border-border pt-4">
                                    <Button
                                        variant="outline"
                                        className="border-border text-foreground hover:bg-muted text-xs"
                                        onClick={() => setSelectedLog(null)}
                                    >
                                        Close
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </DialogContent>
                </Dialog>
            </PageShell>
        </>
    );
}

AuditLogsPage.layout = {
    breadcrumbs,
};
