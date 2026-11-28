import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Check,
    CheckCheck,
    KeyRound,
    Lock,
    Mail,
    Shield,
    ShieldAlert,
    X,
} from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { GroupedPermissions, PermissionDescriptions } from '@/types';

type Props = {
    role: {
        id: number;
        name: string;
        label: string;
        is_system: boolean;
        is_protected?: boolean;
    };
    assignedPermissions: string[];
    groupedPermissions: GroupedPermissions;
    permissionDescriptions?: PermissionDescriptions;
    totalPermissionsCount?: number;
    canDelete?: boolean;
};

type RoleFormData = {
    name: string;
    permissions: string[];
    password?: string;
    verification_code?: string;
    _method: string;
};

export default function RoleEdit({
    role,
    assignedPermissions,
    groupedPermissions,
    permissionDescriptions = {},
    totalPermissionsCount,
}: Props) {
    const isProtectedRole = role.is_protected || role.name === 'super_admin';

    const { data, setData, put, processing, errors, reset, setError, clearErrors } = useForm<RoleFormData>({
        name: role.name,
        permissions: assignedPermissions,
        password: '',
        verification_code: '',
        _method: 'PUT',
    });

    const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
    const [verificationMethod, setVerificationMethod] = useState<'password' | 'email'>('password');
    const [isSendingCode, setIsSendingCode] = useState(false);
    const [codeSentMessage, setCodeSentMessage] = useState<string | null>(null);

    // Calculate actual total permissions available across all functional groups
    const totalPermissions = totalPermissionsCount ?? Object.values(groupedPermissions).reduce(
        (sum, g) => sum + Object.keys(g).length,
        0,
    );

    function handleFormSubmit(e: React.FormEvent) {
        e.preventDefault();

        // If modifying protected Super Admin role, require verification step
        if (isProtectedRole && !data.password && !data.verification_code) {
            setIsVerificationModalOpen(true);
            return;
        }

        executeSave();
    }

    function executeSave() {
        put(`/roles/${role.id}`, {
            preserveScroll: true,
            onError: (err) => {
                if (err.password || err.verification_code) {
                    setIsVerificationModalOpen(true);
                }
            },
            onSuccess: () => {
                setIsVerificationModalOpen(false);
                reset('password', 'verification_code');
            },
        });
    }

    function handleRequestEmailCode() {
        setIsSendingCode(true);
        setCodeSentMessage(null);
        clearErrors('verification_code');

        router.post(
            '/security/verification-code',
            { action: `Update permissions for ${role.label}` },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsSendingCode(false);
                    setCodeSentMessage('A 6-digit verification code has been dispatched to your email.');
                },
                onError: (err) => {
                    setIsSendingCode(false);
                    if (err.verification_code) {
                        setError('verification_code', err.verification_code);
                    }
                },
            },
        );
    }

    function togglePermission(perm: string) {
        if (data.permissions.includes(perm)) {
            setData('permissions', data.permissions.filter((p) => p !== perm));
        } else {
            setData('permissions', [...data.permissions, perm]);
        }
    }

    function selectAllGroup(permissions: Record<string, string>) {
        const groupKeys = Object.keys(permissions);
        const combined = Array.from(new Set([...data.permissions, ...groupKeys]));
        setData('permissions', combined);
    }

    function deselectAllGroup(permissions: Record<string, string>) {
        const groupKeys = new Set(Object.keys(permissions));
        setData('permissions', data.permissions.filter((p) => !groupKeys.has(p)));
    }

    function selectAllGlobal() {
        const allKeys = Object.values(groupedPermissions).flatMap((g) => Object.keys(g));
        setData('permissions', Array.from(new Set(allKeys)));
    }

    function deselectAllGlobal() {
        setData('permissions', []);
    }

    return (
        <>
            <Head title={`Configure Role - ${role.label}`} />
            <PageShell>
                <Heading
                    eyebrow="Roles & Permissions"
                    title={`Configure Role: ${role.label}`}
                    description="Configure the functional authorization permissions allocated to staff members holding this role."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href="/roles" className="gap-2">
                                <ArrowLeft className="size-4" />
                                Back to Roles
                            </Link>
                        </Button>
                    }
                />

                <form onSubmit={handleFormSubmit} className="space-y-6">
                    {/* Role Details Card */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-3.5">
                                <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl border ${
                                    isProtectedRole
                                        ? 'border-brand-burgundy/30 bg-brand-burgundy/10 text-brand-burgundy'
                                        : 'border-border bg-muted/40 text-muted-foreground'
                                }`}>
                                    {isProtectedRole ? <ShieldAlert className="size-6" /> : <Shield className="size-6 text-brand-burgundy" />}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="font-serif text-2xl font-semibold text-foreground">
                                            {role.label}
                                        </h2>
                                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide uppercase ${
                                            isProtectedRole
                                                ? 'bg-brand-burgundy/15 text-brand-burgundy border-brand-burgundy/30'
                                                : role.is_system
                                                ? 'bg-brand-navy/10 text-brand-navy border-brand-navy/20 dark:text-sky-300'
                                                : 'bg-muted text-muted-foreground border-border'
                                        }`}>
                                            {isProtectedRole ? (
                                                <>
                                                    <Lock className="size-3" /> Protected Core Role
                                                </>
                                            ) : role.is_system ? (
                                                'Core System Role'
                                            ) : (
                                                'Custom Role'
                                            )}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {isProtectedRole
                                            ? 'Protected Super Admin role. Changes require administrator verification and are recorded in the audit trail.'
                                            : role.is_system
                                            ? 'System baseline role for departmental hotel workflows.'
                                            : 'Customized departmental role definition.'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full border border-border bg-muted/40 px-3.5 py-1 text-xs font-medium text-foreground">
                                    <strong className="text-brand-burgundy font-semibold">{data.permissions.length}</strong> of {totalPermissions} active permissions
                                </span>
                                <div className="flex items-center gap-1 border-l border-border pl-2">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={selectAllGlobal}
                                        className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <CheckCheck className="size-3.5 mr-1" />
                                        Select All
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={deselectAllGlobal}
                                        className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="size-3.5 mr-1" />
                                        Clear All
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {!role.is_system && (
                            <div className="mt-6 max-w-md space-y-2">
                                <Label htmlFor="role_name" className="text-sm font-medium text-foreground">
                                    Role Display Name
                                </Label>
                                <Input
                                    id="role_name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    className="h-11"
                                />
                                <InputError message={errors.name} />
                            </div>
                        )}
                        <InputError message={errors.permissions} />
                    </div>

                    {/* Functional Permission Groups */}
                    <div className="space-y-6">
                        {Object.entries(groupedPermissions).map(([domain, permissions]) => {
                            const groupKeys = Object.keys(permissions);
                            const selectedInGroup = groupKeys.filter((k) =>
                                data.permissions.includes(k),
                            ).length;
                            const allSelected = selectedInGroup === groupKeys.length && groupKeys.length > 0;

                            return (
                                <div
                                    key={domain}
                                    className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-brand-ivory-deep/40 px-6 py-3.5">
                                        <div className="flex items-center gap-2.5">
                                            <KeyRound className="size-4 text-brand-burgundy" />
                                            <h3 className="font-serif text-lg font-medium text-foreground">
                                                {domain}
                                            </h3>
                                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                                                selectedInGroup > 0
                                                    ? 'bg-brand-burgundy/10 text-brand-burgundy'
                                                    : 'bg-muted text-muted-foreground'
                                            }`}>
                                                {selectedInGroup} of {groupKeys.length} selected
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => selectAllGroup(permissions)}
                                                className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                            >
                                                <Check className="mr-1 size-3 text-emerald-600 dark:text-emerald-400" />
                                                Select All
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => deselectAllGroup(permissions)}
                                                className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                            >
                                                <X className="mr-1 size-3 text-muted-foreground" />
                                                Clear
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
                                        {Object.entries(permissions).map(([permKey, permLabel]) => {
                                            const isChecked = data.permissions.includes(permKey);
                                            const description = permissionDescriptions[permKey];

                                            return (
                                                <label
                                                    key={permKey}
                                                    className={`flex items-start gap-3 rounded-xl border p-3.5 transition-all cursor-pointer ${
                                                        isChecked
                                                            ? 'border-brand-burgundy/40 bg-brand-burgundy/5 text-foreground shadow-sm'
                                                            : 'border-border/70 bg-card hover:bg-muted/30 text-muted-foreground'
                                                    }`}
                                                >
                                                    <Checkbox
                                                        checked={isChecked}
                                                        onCheckedChange={() => togglePermission(permKey)}
                                                        className="mt-0.5 data-[state=checked]:bg-brand-burgundy data-[state=checked]:border-brand-burgundy"
                                                    />
                                                    <div className="space-y-1 min-w-0">
                                                        <span className="text-xs font-semibold text-foreground block leading-tight">
                                                            {permLabel}
                                                        </span>
                                                        {description && (
                                                            <p className="text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                                                                {description}
                                                            </p>
                                                        )}
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Submit Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            {isProtectedRole ? (
                                <>
                                    <Lock className="size-4 text-brand-burgundy shrink-0" />
                                    <span>Protected role update requires administrative identity verification before applying changes.</span>
                                </>
                            ) : (
                                <span>Saving updates will immediately synchronize permissions and apply to active departmental sessions.</span>
                            )}
                        </div>
                        <div className="flex items-center gap-3">
                            <Button type="button" variant="outline" asChild>
                                <Link href="/roles">Cancel</Link>
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="gap-2 bg-brand-burgundy text-white hover:bg-brand-burgundy/90"
                            >
                                {processing && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                                Save Role Permissions
                            </Button>
                        </div>
                    </div>
                </form>

                {/* Security Verification Modal for Sensitive Operations */}
                <Dialog open={isVerificationModalOpen} onOpenChange={setIsVerificationModalOpen}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <div className="flex items-center gap-2 text-brand-burgundy mb-1">
                                <ShieldAlert className="size-5" />
                                <span className="text-xs font-semibold uppercase tracking-wider">Security Re-Authentication</span>
                            </div>
                            <DialogTitle className="font-serif text-xl">Confirm Protected Role Changes</DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground leading-relaxed pt-1">
                                You are modifying permissions for the <strong className="text-foreground">{role.label}</strong> role.
                                Because this role holds core authority, administrative re-verification is required to safeguard against unauthorized modification.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 my-2">
                            {/* Summary of pending changes */}
                            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs space-y-1">
                                <div className="flex justify-between text-muted-foreground">
                                    <span>Target Role:</span>
                                    <strong className="text-foreground">{role.label}</strong>
                                </div>
                                <div className="flex justify-between text-muted-foreground">
                                    <span>Permissions to Assign:</span>
                                    <strong className="text-brand-burgundy font-mono">{data.permissions.length} of {totalPermissions}</strong>
                                </div>
                            </div>

                            {/* Verification method tabs */}
                            <div className="flex rounded-lg border border-border bg-muted/40 p-1 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setVerificationMethod('password')}
                                    className={`flex-1 py-1.5 font-medium rounded-md transition-colors ${
                                        verificationMethod === 'password'
                                            ? 'bg-card text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    Account Password
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setVerificationMethod('email')}
                                    className={`flex-1 py-1.5 font-medium rounded-md transition-colors ${
                                        verificationMethod === 'email'
                                            ? 'bg-card text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    Email Security Code
                                </button>
                            </div>

                            {verificationMethod === 'password' ? (
                                <div className="space-y-2">
                                    <Label htmlFor="auth_password" className="text-xs font-medium text-foreground">
                                        Enter Your Current Account Password
                                    </Label>
                                    <Input
                                        id="auth_password"
                                        type="password"
                                        placeholder="••••••••••••"
                                        value={data.password ?? ''}
                                        onChange={(e) => setData('password', e.target.value)}
                                        className="h-10 text-sm"
                                        autoFocus
                                    />
                                    <InputError message={errors.password} />
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="auth_code" className="text-xs font-medium text-foreground">
                                            One-Time Security Code (6 Digits)
                                        </Label>
                                        <button
                                            type="button"
                                            onClick={handleRequestEmailCode}
                                            disabled={isSendingCode}
                                            className="text-xs text-brand-burgundy hover:underline inline-flex items-center gap-1"
                                        >
                                            <Mail className="size-3" />
                                            {isSendingCode ? 'Sending...' : 'Send Security Code'}
                                        </button>
                                    </div>
                                    <Input
                                        id="auth_code"
                                        type="text"
                                        maxLength={6}
                                        placeholder="123456"
                                        value={data.verification_code ?? ''}
                                        onChange={(e) => setData('verification_code', e.target.value)}
                                        className="h-10 text-sm font-mono tracking-widest text-center"
                                    />
                                    {codeSentMessage && (
                                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                            {codeSentMessage}
                                        </p>
                                    )}
                                    <InputError message={errors.verification_code} />
                                </div>
                            )}

                            <div className="flex items-start gap-2 text-[11px] text-muted-foreground bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg">
                                <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                <span>Security verification confirms your administrative identity. All sensitive role modifications are immutably logged.</span>
                            </div>
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <DialogClose asChild>
                                <Button type="button" variant="outline" disabled={processing}>
                                    Cancel
                                </Button>
                            </DialogClose>
                            <Button
                                type="button"
                                onClick={executeSave}
                                disabled={processing || (verificationMethod === 'password' && !data.password) || (verificationMethod === 'email' && !data.verification_code)}
                                className="gap-2 bg-brand-burgundy text-white hover:bg-brand-burgundy/90"
                            >
                                {processing && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                                Authorize & Save
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </>
    );
}

RoleEdit.layout = {
    breadcrumbs: [
        { title: 'Administration', href: '#' },
        { title: 'Roles & Permissions', href: '/roles' },
        { title: 'Configure Role' },
    ],
};
