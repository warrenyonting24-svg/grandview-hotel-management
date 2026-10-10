import { Form, Head, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    KeyRound,
    Laptop,
    Loader2,
    Lock,
    Shield,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import { useRef, useState } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { edit } from '@/routes/security';
import type { Auth } from '@/types';

type Props = {
    passwordRules: string;
    status?: string;
};

type PageProps = {
    auth: Auth;
};

export default function Security(props: Props) {
    const { auth } = usePage<PageProps>().props;
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const [typedPassword, setTypedPassword] = useState('');

    const hasMinLength = typedPassword.length >= 8;
    const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>]/.test(typedPassword);

    return (
        <div className="space-y-6">
            <Head title="Security settings" />

            {/* Change Password Form */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Change Password"
                        description="Ensure your account is using a long, random password to protect hotel operations."
                    />
                    <Badge
                        variant="outline"
                        className="border-[#C8A96B]/50 bg-[#C8A96B]/10 text-brand-gold-soft font-semibold text-xs self-start sm:self-auto"
                    >
                        Encrypted &amp; Hashed
                    </Badge>
                </div>

                <Form
                    {...SecurityController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    resetOnError={[
                        'password',
                        'password_confirmation',
                        'current_password',
                    ]}
                    resetOnSuccess
                    onError={(errors) => {
                        if (errors.password) {
                            passwordInput.current?.focus();
                        }
                        if (errors.current_password) {
                            currentPasswordInput.current?.focus();
                        }
                    }}
                    onSuccess={() => setTypedPassword('')}
                    className="space-y-5"
                >
                    {({ errors, processing }) => (
                        <>
                            {/* Current Password */}
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="current_password"
                                    className="text-xs font-semibold text-foreground"
                                >
                                    Current password
                                </Label>
                                <PasswordInput
                                    id="current_password"
                                    ref={currentPasswordInput}
                                    name="current_password"
                                    className="h-10 text-xs bg-background/50 border-border"
                                    autoComplete="current-password"
                                    placeholder="Enter current password"
                                    required
                                />
                                <InputError message={errors.current_password} />
                            </div>

                            {/* New Password */}
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="password"
                                    className="text-xs font-semibold text-foreground"
                                >
                                    New password
                                </Label>
                                <PasswordInput
                                    id="password"
                                    ref={passwordInput}
                                    name="password"
                                    value={typedPassword}
                                    onChange={(e) => setTypedPassword(e.target.value)}
                                    className="h-10 text-xs bg-background/50 border-border"
                                    autoComplete="new-password"
                                    placeholder="Enter new strong password"
                                    passwordrules={props.passwordRules}
                                    required
                                />
                                <InputError message={errors.password} />

                                {/* Password requirements checklist */}
                                {typedPassword && (
                                    <div className="flex flex-wrap gap-3 pt-1 text-[11px]">
                                        <span
                                            className={
                                                hasMinLength
                                                    ? 'text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1'
                                                    : 'text-muted-foreground flex items-center gap-1'
                                            }
                                        >
                                            <CheckCircle2 className="size-3.5" />
                                            At least 8 characters
                                        </span>
                                        <span
                                            className={
                                                hasNumberOrSymbol
                                                    ? 'text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1'
                                                    : 'text-muted-foreground flex items-center gap-1'
                                            }
                                        >
                                            <CheckCircle2 className="size-3.5" />
                                            Includes number or symbol
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Confirm Password */}
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="password_confirmation"
                                    className="text-xs font-semibold text-foreground"
                                >
                                    Confirm new password
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    className="h-10 text-xs bg-background/50 border-border"
                                    autoComplete="new-password"
                                    placeholder="Re-enter new password"
                                    passwordrules={props.passwordRules}
                                    required
                                />
                                <InputError message={errors.password_confirmation} />
                            </div>

                            <div className="flex items-center gap-4 pt-2">
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    className="bg-brand-burgundy text-white hover:bg-brand-burgundy-hover h-9 px-4 text-xs font-medium shadow-2xs gap-1.5"
                                    data-test="update-password-button"
                                >
                                    {processing ? (
                                        <>
                                            <Loader2 className="size-3.5 animate-spin text-[#C8A96B]" />
                                            Updating Password…
                                        </>
                                    ) : (
                                        <>
                                            <ShieldCheck className="size-3.5 text-[#C8A96B]" />
                                            Update Password
                                        </>
                                    )}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </div>

            {/* Session Security Information */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
                    <Heading
                        variant="small"
                        title="Session Security"
                        description="Active browser sessions and device authorization policies."
                    />
                    <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium text-xs self-start sm:self-auto"
                    >
                        Active Session
                    </Badge>
                </div>

                <div className="rounded-xl border border-border/60 bg-background/50 p-4 space-y-3">
                    <div className="flex items-start gap-3">
                        <Laptop className="size-5 text-brand-burgundy dark:text-rose-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <div className="font-semibold text-xs text-foreground flex items-center gap-2">
                                Current Browser Session
                                <span className="inline-flex size-2 rounded-full bg-emerald-500" />
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                                You are signed in as <strong className="text-foreground">{auth.user.email}</strong>.
                                For your security, updating your password automatically terminates all other
                                active browser sessions on remote devices and workstations.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

Security.layout = {
    breadcrumbs: [
        {
            title: 'Security settings',
            href: edit(),
        },
    ],
};
