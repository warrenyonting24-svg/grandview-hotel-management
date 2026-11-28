import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Check, CheckCheck, KeyRound, Shield, X } from 'lucide-react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { GroupedPermissions, PermissionDescriptions } from '@/types';

type Props = {
    groupedPermissions: GroupedPermissions;
    permissionDescriptions?: PermissionDescriptions;
    totalPermissionsCount?: number;
};

type CreateRoleFormData = {
    name: string;
    permissions: string[];
};

export default function RoleCreate({
    groupedPermissions,
    permissionDescriptions = {},
    totalPermissionsCount,
}: Props) {
    const { data, setData, post, processing, errors } = useForm<CreateRoleFormData>({
        name: '',
        permissions: [],
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        post('/roles');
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

    const totalPermissions = totalPermissionsCount ?? Object.values(groupedPermissions).reduce(
        (sum, g) => sum + Object.keys(g).length,
        0,
    );

    return (
        <>
            <Head title="Create Role - Grandview Hotel" />
            <PageShell>
                <Heading
                    eyebrow="Roles & Permissions"
                    title="Create New Role"
                    description="Define a custom hotel departmental role and allocate granular authorization permissions."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href="/roles" className="gap-2">
                                <ArrowLeft className="size-4" />
                                Back to Roles
                            </Link>
                        </Button>
                    }
                />

                <form onSubmit={submit} className="space-y-6">
                    {/* Role Details Card */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-3.5">
                                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-burgundy/10 text-brand-burgundy">
                                    <Shield className="size-6" />
                                </div>
                                <div>
                                    <h2 className="font-serif text-2xl font-semibold text-foreground">
                                        Role Definition
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Specify the identifier and select the permitted operational capabilities.
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full border border-border bg-muted/40 px-3.5 py-1 text-xs font-medium text-foreground">
                                    <strong className="text-brand-burgundy font-semibold">{data.permissions.length}</strong> of {totalPermissions} selected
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

                        <div className="mt-6 max-w-md space-y-2">
                            <Label htmlFor="role_name" className="text-sm font-medium text-foreground">
                                Role Name / Title
                            </Label>
                            <Input
                                id="role_name"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="e.g. Concierge Supervisor"
                                className="h-11"
                            />
                            <p className="text-[11px] text-muted-foreground">
                                Choose a clear departmental title. System roles like Super Admin, Manager, and Front Desk are reserved.
                            </p>
                            <InputError message={errors.name} />
                        </div>
                        <InputError message={errors.permissions} />
                    </div>

                    {/* Functional Permission Groups */}
                    <div className="space-y-6">
                        {Object.entries(groupedPermissions).map(([domain, permissions]) => {
                            const groupKeys = Object.keys(permissions);
                            const selectedInGroup = groupKeys.filter((k) =>
                                data.permissions.includes(k),
                            ).length;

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
                        <span className="text-xs text-muted-foreground">
                            The newly created role will immediately become available in the staff provisioning directory.
                        </span>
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
                                Create Custom Role
                            </Button>
                        </div>
                    </div>
                </form>
            </PageShell>
        </>
    );
}

RoleCreate.layout = {
    breadcrumbs: [
        { title: 'Administration', href: '#' },
        { title: 'Roles & Permissions', href: '/roles' },
        { title: 'Create Role' },
    ],
};
