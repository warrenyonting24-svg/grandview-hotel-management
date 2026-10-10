import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, KeyRound, Shield, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { index, update } from '@/actions/App/Http/Controllers/StaffController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import PasswordInput from '@/components/password-input';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatRoleLabel } from '@/lib/format';
import type { RoleOption, StaffRole, StaffUser } from '@/types';

type Props = {
    staffUser: StaffUser;
    allowedRoles: RoleOption[];
    groupedPermissions?: Record<string, Record<string, string>>;
    userDirectPermissions?: string[];
    rolePermissions?: string[];
};

type EditFormData = {
    name: string;
    email: string;
    role: StaffRole;
    is_active: boolean;
    password: string;
    password_confirmation: string;
    permissions: string[];
    _method: string;
};

export default function EditStaff({
    staffUser,
    allowedRoles,
    groupedPermissions = {},
    userDirectPermissions = [],
    rolePermissions = [],
}: Props) {
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const { data, setData, put, processing, errors } = useForm<EditFormData>({
        name: staffUser.name,
        email: staffUser.email,
        role: staffUser.role,
        is_active: staffUser.is_active,
        password: '',
        password_confirmation: '',
        permissions: userDirectPermissions,
        _method: 'PUT',
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        put(update.url(staffUser));
    }

    function togglePermission(perm: string) {
        if (data.permissions.includes(perm)) {
            setData('permissions', data.permissions.filter((p) => p !== perm));
        } else {
            setData('permissions', [...data.permissions, perm]);
        }
    }

    function handleDelete() {
        setIsDeleting(true);
        router.delete(`/staff/${staffUser.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setIsDeleteDialogOpen(false);
            },
        });
    }

    return (
        <>
            <Head title={`Edit ${staffUser.name}`} />
            <PageShell narrow>
                <Heading
                    eyebrow="Administration"
                    title={`Edit ${staffUser.name}`}
                    description="Update the staff member’s profile, account access, role, and direct Spatie permissions."
                    actions={
                        <div className="flex items-center gap-2">
                            <Button variant="outline" asChild>
                                <Link href={index()} className="gap-2">
                                    <ArrowLeft className="size-4" />
                                    Back to Staff
                                </Link>
                            </Button>
                        </div>
                    }
                />

                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                    <div className="border-b border-border bg-brand-ivory-deep/60 px-6 py-4">
                        <h2 className="font-serif text-xl text-foreground">Account Information</h2>
                    </div>

                    <form onSubmit={submit} className="space-y-8 p-6 md:p-8">
                        <div className="grid gap-6 md:grid-cols-2">
                            <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="name" className="text-sm font-medium text-foreground">Full name</Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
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
                                        <SelectValue />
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
                        </div>

                        {/* Password Section */}
                        <div className="rounded-2xl border border-border bg-brand-ivory/60 p-4 md:p-5">
                            <div className="mb-4">
                                <h3 className="font-serif text-xl text-foreground">Password Update</h3>
                                <p className="mt-1 text-sm text-muted-foreground">Leave blank to keep the current password unchanged.</p>
                            </div>

                            <div className="grid gap-6 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="password" className="text-sm font-medium text-foreground">New password</Label>
                                    <PasswordInput
                                        id="password"
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        autoComplete="new-password"
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password_confirmation" className="text-sm font-medium text-foreground">Confirm new password</Label>
                                    <PasswordInput
                                        id="password_confirmation"
                                        value={data.password_confirmation}
                                        onChange={(e) => setData('password_confirmation', e.target.value)}
                                        autoComplete="new-password"
                                    />
                                    <InputError message={errors.password_confirmation} />
                                </div>
                            </div>
                        </div>

                        {/* Direct Spatie Permissions */}
                        {Object.keys(groupedPermissions).length > 0 && (
                            <div className="rounded-2xl border border-border bg-card p-5">
                                <div className="mb-4">
                                    <div className="flex items-center gap-2">
                                        <KeyRound className="size-4 text-brand-burgundy" />
                                        <h3 className="font-serif text-xl text-foreground">Direct Spatie Permissions</h3>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Assign direct permissions to this user that apply alongside their role ({formatRoleLabel(data.role)}).
                                    </p>
                                </div>

                                <div className="space-y-5">
                                    {Object.entries(groupedPermissions).map(([domain, permissions]) => (
                                        <div key={domain} className="rounded-xl border border-border/70 bg-muted/20 p-4">
                                            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                                {domain}
                                            </h4>
                                            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                                                {Object.entries(permissions).map(([permKey, permLabel]) => {
                                                    const isGrantedByRole = rolePermissions.includes(permKey);
                                                    const isChecked = data.permissions.includes(permKey);

                                                    return (
                                                        <label
                                                            key={permKey}
                                                            className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors cursor-pointer ${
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
                                                                {isGrantedByRole && (
                                                                    <span className="inline-block text-[10px] text-emerald-600 dark:text-emerald-400">
                                                                        ✓ Inherited via role
                                                                    </span>
                                                                )}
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

                        <div className="flex flex-col-reverse justify-between gap-3 border-t border-border pt-6 sm:flex-row">
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={() => setIsDeleteDialogOpen(true)}
                                className="gap-2"
                            >
                                <Trash2 className="size-4" />
                                Delete User
                            </Button>

                            <div className="flex gap-2">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={index()}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    Save changes
                                </Button>
                            </div>
                        </div>
                    </form>
                </div>
            </PageShell>

            {/* Delete Confirmation Modal */}
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl">Confirm Delete User</DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground">
                            Are you sure you want to permanently delete user <strong className="text-foreground">{staffUser.name}</strong> ({staffUser.email})?
                            This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2">
                        <DialogClose asChild>
                            <Button variant="outline" disabled={isDeleting}>Cancel</Button>
                        </DialogClose>
                        <Button
                            variant="destructive"
                            onClick={handleDelete}
                            disabled={isDeleting}
                            className="gap-2"
                        >
                            {isDeleting && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                            Confirm Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

EditStaff.layout = {
    breadcrumbs: [
        { title: 'Staff / Users', href: index() },
        { title: 'Edit staff member' },
    ],
};
