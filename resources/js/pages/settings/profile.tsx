import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowUpRight,
    Camera,
    CheckCircle2,
    Loader2,
    Shield,
    Trash2,
    User as UserIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useInitials } from '@/hooks/use-initials';
import { formatRole } from '@/lib/format';
import { show as showAccount } from '@/routes/account';
import { destroy as destroyAvatar } from '@/routes/profile/avatar';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
};

export default function Profile({
    mustVerifyEmail,
    status,
}: {
    mustVerifyEmail: boolean;
    status?: string;
    passwordRules?: string;
}) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);
    const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);

    useEffect(() => {
        return () => {
            if (imagePreview?.startsWith('blob:')) {
                URL.revokeObjectURL(imagePreview);
            }
        };
    }, [imagePreview]);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setFileError(null);
        const file = event.target.files?.[0];
        if (!file) {
            setImagePreview(null);
            return;
        }

        // Validate file size (2MB)
        if (file.size > 2 * 1024 * 1024) {
            setFileError('The selected file exceeds the 2MB size limit. Please choose a smaller image.');
            if (fileInputRef.current) fileInputRef.current.value = '';
            setImagePreview(null);
            return;
        }

        // Validate format
        const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!validTypes.includes(file.type)) {
            setFileError('Supported formats are JPG, PNG, WebP, or GIF.');
            if (fileInputRef.current) fileInputRef.current.value = '';
            setImagePreview(null);
            return;
        }

        setImagePreview(URL.createObjectURL(file));
    };

    const handleRemoveAvatar = () => {
        setFileError(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        setImagePreview(null);

        if (auth.user.avatar) {
            setIsRemovingAvatar(true);
            router.delete(destroyAvatar.url(), {
                preserveScroll: true,
                onFinish: () => setIsRemovingAvatar(false),
            });
        }
    };

    return (
        <div className="space-y-6">
            <Head title="Profile settings" />

            {/* 1. Personal Information & Photo */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Personal Information"
                        description="Update your photo, display name, and verified email address."
                    />
                    <Badge
                        variant="outline"
                        className="border-[#C8A96B]/50 bg-[#C8A96B]/10 text-brand-gold-soft font-semibold text-xs self-start sm:self-auto"
                    >
                        Hotel Identity
                    </Badge>
                </div>

                <Form
                    {...ProfileController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    onSuccess={() => {
                        if (fileInputRef.current) {
                            fileInputRef.current.value = '';
                        }
                        setImagePreview(null);
                        setFileError(null);
                    }}
                    className="space-y-6"
                >
                    {({ processing, errors }) => (
                        <>
                            {/* Profile Photo Management */}
                            <div className="space-y-3 border-b border-border/60 pb-6">
                                <Label className="text-xs font-semibold text-foreground">
                                    Profile photo
                                </Label>
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                                    <Avatar className="size-20 shrink-0 overflow-hidden rounded-full border-2 border-[#C8A96B]/50 shadow-sm">
                                        <AvatarImage
                                            src={imagePreview ?? auth.user.avatar}
                                            alt={auth.user.name}
                                            className="object-cover"
                                        />
                                        <AvatarFallback className="rounded-full bg-brand-burgundy font-serif text-xl font-bold tracking-wider text-white">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>

                                    <div className="flex flex-col gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                name="avatar"
                                                className="hidden"
                                                accept="image/jpeg,image/png,image/jpg,image/webp,image/gif"
                                                onChange={handleFileChange}
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => fileInputRef.current?.click()}
                                                className="h-8 text-xs font-medium gap-1.5"
                                            >
                                                <Camera className="size-3.5 text-[#C8A96B]" />
                                                {imagePreview || auth.user.avatar ? 'Change photo' : 'Upload photo'}
                                            </Button>

                                            {(imagePreview || auth.user.avatar) && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    disabled={isRemovingAvatar}
                                                    onClick={handleRemoveAvatar}
                                                    className="h-8 text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5"
                                                >
                                                    <Trash2 className="size-3.5" />
                                                    {isRemovingAvatar ? 'Removing…' : 'Remove photo'}
                                                </Button>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-muted-foreground">
                                            Supported: JPG, PNG, WebP or GIF. Maximum file size: 2MB.
                                        </p>
                                        {fileError && (
                                            <p className="text-xs text-destructive font-medium">
                                                {fileError}
                                            </p>
                                        )}
                                        <InputError message={errors.avatar} />
                                    </div>
                                </div>
                            </div>

                            {/* Full Name */}
                            <div className="grid gap-2">
                                <Label htmlFor="name" className="text-xs font-semibold text-foreground">
                                    Full name
                                </Label>
                                <Input
                                    id="name"
                                    name="name"
                                    className="h-10 text-xs bg-background/50 border-border"
                                    defaultValue={auth.user.name}
                                    required
                                    autoComplete="name"
                                    placeholder="Enter your full name"
                                />
                                <InputError message={errors.name} />
                            </div>

                            {/* Email Address */}
                            <div className="grid gap-2">
                                <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                                    Email address
                                </Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    className="h-10 text-xs bg-background/50 border-border"
                                    defaultValue={auth.user.email}
                                    required
                                    autoComplete="username"
                                    placeholder="Enter your registered email address"
                                />
                                <InputError message={errors.email} />
                            </div>

                            {/* Unverified Email Notice */}
                            {mustVerifyEmail && auth.user.email_verified_at === null && (
                                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                                    <div className="flex items-center gap-1.5 font-semibold">
                                        <AlertCircle className="size-4" />
                                        Your email address is unverified
                                    </div>
                                    <p className="leading-relaxed">
                                        Please confirm your email address to ensure uninterrupted access.{' '}
                                        <Link
                                            href={send.url()}
                                            method="post"
                                            as="button"
                                            className="font-medium underline hover:text-amber-900 dark:hover:text-amber-200"
                                        >
                                            Click here to re-send verification email.
                                        </Link>
                                    </p>

                                    {status === 'verification-link-sent' && (
                                        <div className="pt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                            A new verification link has been sent to your email address.
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Save Button */}
                            <div className="flex items-center gap-4 pt-2">
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover h-9 px-4 text-xs font-medium shadow-2xs gap-1.5"
                                    data-test="update-profile-button"
                                >
                                    {processing ? (
                                        <>
                                            <Loader2 className="size-3.5 animate-spin text-[#C8A96B]" />
                                            Saving Changes…
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 className="size-3.5 text-[#C8A96B]" />
                                            Save Changes
                                        </>
                                    )}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </div>

            {/* 2. Account Information Summary Callout */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-3">
                    <div className="space-y-0.5">
                        <h3 className="font-serif font-bold text-base text-foreground">
                            Account Metadata &amp; Authorizations
                        </h3>
                        <p className="text-xs text-muted-foreground">
                            Assigned system role and Spatie RBAC operational permissions.
                        </p>
                    </div>

                    <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs">
                        <Link href={showAccount.url()}>
                            View Account Details
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-xl border border-border/60 bg-background/50 p-3.5 space-y-1">
                        <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                            Assigned Role
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-serif font-semibold text-foreground">
                                {formatRole(auth.user.role)}
                            </span>
                            <Badge
                                variant="outline"
                                className="border-[#C8A96B]/50 bg-[#C8A96B]/10 text-brand-gold-soft font-mono text-[10px] font-bold tracking-wider uppercase"
                            >
                                {auth.user.role}
                            </Badge>
                        </div>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-background/50 p-3.5 space-y-1">
                        <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                            Account Status
                        </span>
                        <div className="flex items-center gap-2 mt-0.5 font-medium text-foreground">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            Active &amp; Operational
                        </div>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-background/50 p-3.5 space-y-1">
                        <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                            Security Verification
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5 font-medium text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-3.5" />
                            {auth.user.email_verified_at ? 'Email Verified' : 'Unverified'}
                        </div>
                    </div>
                </div>
            </div>

            {/* 3. Account Deletion Policy */}
            <DeleteUser />
        </div>
    );
}

Profile.layout = {
    breadcrumbs: [
        {
            title: 'Profile settings',
            href: edit(),
        },
    ],
};
