import { Head, Link, useForm } from '@inertiajs/react';
import { index, update } from '@/actions/App/Http/Controllers/StaffController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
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
};

type EditFormData = {
    name: string;
    email: string;
    role: StaffRole;
    is_active: boolean;
    password: string;
    password_confirmation: string;
    _method: string;
};

export default function EditStaff({ staffUser, allowedRoles }: Props) {
    const { data, setData, put, processing, errors } = useForm<EditFormData>({
        name: staffUser.name,
        email: staffUser.email,
        role: staffUser.role,
        is_active: staffUser.is_active,
        password: '',
        password_confirmation: '',
        _method: 'PUT',
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        put(update.url(staffUser));
    }

    return (
        <>
            <Head title={`Edit ${staffUser.name}`} />
            <PageShell narrow>
                <Heading
                    eyebrow="Administration"
                    title={`Edit ${staffUser.name}`}
                    description="Update the staff member’s profile, account access, and login status."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()}>Back to staff</Link>
                        </Button>
                    }
                />

                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                    <div className="border-b border-border bg-brand-ivory-deep/60 px-6 py-4">
                        <h2 className="font-serif text-xl text-foreground">Account information</h2>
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
                                                {formatRoleLabel(role.value)}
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

                        <div className="rounded-2xl border border-border bg-brand-ivory/60 p-4 md:p-5">
                            <div className="mb-4 flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="font-serif text-xl text-foreground">Password</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">Leave blank to keep the current password.</p>
                                </div>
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

                        <div className="flex flex-col-reverse justify-end gap-3 border-t border-border pt-6 sm:flex-row">
                            <Button type="button" variant="outline" asChild>
                                <Link href={index()}>Cancel</Link>
                            </Button>
                            <Button type="submit" disabled={processing}>
                                Save changes
                            </Button>
                        </div>
                    </form>
                </div>
            </PageShell>
        </>
    );
}

EditStaff.layout = {
    breadcrumbs: [
        { title: 'Staff / Users', href: index() },
        { title: 'Edit staff member' },
    ],
};
