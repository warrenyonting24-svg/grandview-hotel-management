import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login } from '@/routes';
import { email } from '@/routes/password';

interface ForgotPasswordProps {
    status?: string;
    initialEmail?: string;
}

export default function ForgotPassword({ status, initialEmail }: ForgotPasswordProps) {
    return (
        <>
            <Head title="Forgot Password - Grandview Hotel & Suites" />

            {status && (
                <div className="mb-6 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {status}
                </div>
            )}

            <Form {...email.form()} className="flex flex-col gap-6">
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-5">
                            <div className="grid gap-1.5">
                                <Label htmlFor="email" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                    Email address
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    autoComplete="email"
                                    autoFocus
                                    required
                                    defaultValue={initialEmail ?? ''}
                                    placeholder="name@example.com"
                                    className="h-11 bg-card"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <p className="text-xs text-muted-foreground leading-relaxed">
                                Enter your registered email address. We will send a secure 6-digit verification code valid for 5 minutes.
                            </p>

                            <Button
                                type="submit"
                                className="mt-2 h-11 w-full text-sm font-medium"
                                loading={processing}
                                loadingText="Sending code..."
                                disabled={processing}
                                data-test="send-otp-button"
                            >
                                Send Verification Code
                            </Button>
                        </div>

                        <div className="border-t border-border pt-5 text-center text-xs text-muted-foreground">
                            Remember your credentials?{' '}
                            <TextLink
                                href={login()}
                                className="font-medium text-brand-burgundy dark:text-brand-gold-text transition-colors hover:underline"
                            >
                                Return to sign in
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Password Assistance',
    description: 'Enter your registered email address to receive a 6-digit verification code.',
};
