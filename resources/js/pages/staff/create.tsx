import { Head, Link, useForm } from '@inertiajs/react';
import { index, store } from '@/actions/App/Http/Controllers/StaffController';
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
import type { RoleOption, StaffRole } from '@/types';

type Props = {
    allowedRoles: RoleOption[];
};

type StaffFormData = {
    name: string;
    email: string;
    role: StaffRole | '';
    password: string;
    password_confirmation: string;
    is_active: boolean;
};

export default function CreateStaff({ allowedRoles }: Props) {
    const { data, setData, post, processing, errors } = useForm<StaffFormData>({
        name: '',
        email: '',
        role: '',
        password: '',
        password_confirmation: '',
        is_active: true,
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        post(store.url());
    }

    return (
        <>
            <Head title="Add staff member" />
            <PageShell narrow>
                <Heading
                    eyebrow="Administration"
                    title="Add staff member"
                    description="Create a hotel staff account with the appropriate access level."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={index()}>Back to staff</Link>
                        </Button>
                    }
                />

                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(15,28,46,0.04)]">
                    <div className="border-b border-border bg-brand-ivory-deep/60 px-6 py-4">
                        <h2 className="font-serif text-xl text-foreground">Account details</h2>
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
                                        <SelectValue placeholder="Select a role" />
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
                            </div>

                            <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="password" className="text-sm font-medium text-foreground">Password</Label>
                                <PasswordInput
                                    id="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    autoComplete="new-password"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="space-y-2 md:col-span-2">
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

                        <div className="flex flex-col-reverse justify-end gap-3 border-t border-border pt-6 sm:flex-row">
                            <Button type="button" variant="outline" asChild>
                                <Link href={index()}>Cancel</Link>
                            </Button>
                            <Button type="submit" disabled={processing}>
                                Create staff member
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
