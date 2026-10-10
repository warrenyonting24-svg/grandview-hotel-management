import { Form, Head } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login } from '@/routes';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
    passwordRules?: string;
    status?: string;
};

export default function ResetPassword({ token, email, passwordRules, status }: Props) {
    return (
        <>
            <Head title="Set New Password - Grandview Hotel & Suites" />

            {/* Verification badge */}
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                <ShieldCheck className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>One-Time Password verified. Enter your new password below.</span>
            </div>

            {status && (
                <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {status}
                </div>
            )}

            <Form
                {...update.form()}
                transform={(data) => ({ ...data, token, email })}
                resetOnSuccess={['password', 'password_confirmation']}
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <div className="grid gap-5">
                        {/* Email (Read only) */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="email" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Account email
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={email}
                                readOnly
                                className="h-11 bg-muted/60 text-muted-foreground cursor-not-allowed select-none"
                            />
                            <InputError message={errors.email} />
                        </div>

                        {/* New Password */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="password" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                New password
                            </Label>
                            <PasswordInput
                                id="password"
                                name="password"
                                autoComplete="new-password"
                                autoFocus
                                required
                                placeholder="••••••••"
                                passwordrules={passwordRules}
                                className="h-11 bg-card"
                            />
                            <InputError message={errors.password} />
                            <p className="text-[11px] text-muted-foreground">
                                Minimum 8 characters with a mix of letters, numbers, and symbols.
                            </p>
                        </div>

                        {/* Confirm Password */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="password_confirmation" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Confirm new password
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                autoComplete="new-password"
                                required
                                placeholder="••••••••"
                                passwordrules={passwordRules}
                                className="h-11 bg-card"
                            />
                            <InputError message={errors.password_confirmation} />
                        </div>

                        {/* Submit */}
                        <Button
                            type="submit"
                            className="mt-2 h-11 w-full text-sm font-medium"
                            loading={processing}
                            loadingText="Updating password..."
                            disabled={processing}
                            data-test="reset-password-button"
                        >
                            Update Password
                        </Button>

                        <div className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
                            Cancel and return to{' '}
                            <TextLink
                                href={login()}
                                className="font-medium text-brand-burgundy dark:text-brand-gold-text transition-colors hover:underline"
                            >
                                sign in
                            </TextLink>
                        </div>
                    </div>
                )}
            </Form>
        </>
    );
}

ResetPassword.layout = {
    title: 'Create New Password',
    description: 'Ensure your account stays secure by setting a strong password.',
};
