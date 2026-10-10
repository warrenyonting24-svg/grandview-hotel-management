import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { index, store } from '@/actions/App/Http/Controllers/StaffController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatRoleLabel } from '@/lib/format';
import type { RoleOption, StaffRole } from '@/types';

type Props = {
    allowedRoles: RoleOption[];
    groupedPermissions?: Record<string, Record<string, string>>;
};

type StaffFormData = {
    name: string;
    email: string;
    role: StaffRole | '';
    password: string;
    password_confirmation: string;
    is_active: boolean;
    permissions: string[];
};

export default function CreateStaff({ allowedRoles, groupedPermissions = {} }: Props) {
    const { data, setData, post, processing, errors } = useForm<StaffFormData>({
        name: '',
        email: '',
        role: '',
        password: '',
        password_confirmation: '',
        is_active: true,
        permissions: [],
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        post(store.url());
    }

    function togglePermission(perm: string) {
        if (data.permissions.includes(perm)) {
            setData('permissions', data.permissions.filter((p) => p !== perm));
        } else {
            setData('permissions', [...data.permissions, perm]);
        }
    }

    return (
        <>
            <Head title="Add Staff / User" />
            <PageShell narrow>
                <Heading
                    eyebrow="Administration"
                    title="Add Staff / User"
                    description="Create a new user account with role assignment and optional direct Spatie permissions."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()} className="gap-2">
                                <ArrowLeft className="size-4" />
                                Back to Staff
                            </Link>
                        </Button>
                    }
                />

                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                    <div className="border-b border-border bg-brand-ivory-deep/60 px-6 py-4">
                        <h2 className="font-serif text-xl text-foreground">Account Details</h2>
                    </div>

                    <form onSubmit={submit} className="space-y-8 p-6 md:p-8">
                        <div className="grid gap-6 md:grid-cols-2">
                            <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="name" className="text-sm font-medium text-foreground">Full name</Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Eleanor Vance"
                                    autoComplete="name"
                                    className="h-11"
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="email" className="text-sm font-medium text-foreground">Email address</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="eleanor.vance@grandview.test"
                                    autoComplete="email"
                                    className="h-11"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="role" className="text-sm font-medium text-foreground">Role</Label>
                                <Select
                                    value={data.role}
                                    onValueChange={(value) => setData('role', value as StaffRole)}
                                >
                                    <SelectTrigger id="role" className="h-11 w-full">
                                        <SelectValue placeholder="Select a role" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {allowedRoles.map((role) => (
                                            <SelectItem key={role.value} value={role.value}>
                                                {role.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.role} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="is_active" className="text-sm font-medium text-foreground">Account status</Label>
                                <Select
                                    value={data.is_active ? 'active' : 'inactive'}
                                    onValueChange={(value) => setData('is_active', value === 'active')}
                                >
                                    <SelectTrigger id="is_active" className="h-11 w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.is_active} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password" className="text-sm font-medium text-foreground">Password</Label>
                                <PasswordInput
                                    id="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    autoComplete="new-password"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password_confirmation" className="text-sm font-medium text-foreground">Confirm password</Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    value={data.password_confirmation}
                                    onChange={(e) => setData('password_confirmation', e.target.value)}
                                    autoComplete="new-password"
                                />
                                <InputError message={errors.password_confirmation} />
                            </div>
                        </div>

                        {/* Optional Direct Permissions */}
                        {Object.keys(groupedPermissions).length > 0 && (
                            <div className="rounded-2xl border border-border bg-card p-5">
                                <div className="mb-4">
                                    <div className="flex items-center gap-2">
                                        <KeyRound className="size-4 text-brand-burgundy" />
                                        <h3 className="font-serif text-xl text-foreground">Direct Spatie Permissions (Optional)</h3>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        In addition to the selected role, you can grant direct Spatie permissions to this user.
                                    </p>
                                </div>

                                <div className="space-y-4">
                                    {Object.entries(groupedPermissions).map(([domain, permissions]) => (
                                        <div key={domain} className="rounded-xl border border-border/70 bg-muted/20 p-4">
                                            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                                {domain}
                                            </h4>
                                            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                                                {Object.entries(permissions).map(([permKey, permLabel]) => {
                                                    const isChecked = data.permissions.includes(permKey);

                                                    return (
                                                        <label
                                                            key={permKey}
                                                            className={`flex items-start gap-2.5 rounded-lg border p-2 text-xs transition-colors cursor-pointer ${
                                                                isChecked
                                                                    ? 'border-brand-burgundy/40 bg-brand-burgundy/5'
                                                                    : 'border-border/60 bg-card hover:bg-muted/40'
                                                            }`}
                                                        >
                                                            <Checkbox
                                                                checked={isChecked}
                                                                onCheckedChange={() => togglePermission(permKey)}
                                                                className="mt-0.5"
                                                            />
                                                            <div className="space-y-0.5 min-w-0">
                                                                <span className="font-medium text-foreground block">
                                                                    {permLabel}
                                                                </span>
                                                                <span className="font-mono text-[10px] text-muted-foreground block truncate">
                                                                    {permKey}
                                                                </span>
                                                            </div>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col-reverse justify-end gap-3 border-t border-border pt-6 sm:flex-row">
                            <Button type="button" variant="outline" asChild>
                                <Link href={index()}>Cancel</Link>
                            </Button>
                            <Button type="submit" disabled={processing}>
                                Create user
                            </Button>
                        </div>
                    </form>
                </div>
            </PageShell>
        </>
    );
}

CreateStaff.layout = {
    breadcrumbs: [
        { title: 'Staff / Users', href: index() },
        { title: 'Add staff member' },
    ],
};
