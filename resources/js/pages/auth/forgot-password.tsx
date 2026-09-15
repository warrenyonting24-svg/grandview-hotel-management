import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="Forgot password - Grandview Hotel & Suites" />

            {status && (
                <div className="mb-6 border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {status}
                </div>
            )}

            <Form {...email.form()} className="flex flex-col gap-6">
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-5">
                            <div className="grid gap-1.5">
                                <Label htmlFor="email" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                    Email address
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    autoComplete="off"
                                    autoFocus
                                    required
                                    placeholder="email@example.com"
                                    className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <Button
                                type="submit"
                                className="mt-3 h-11 w-full bg-[#7d2838] text-sm font-medium text-white shadow-none transition-colors hover:bg-[#67202e]"
                                disabled={processing}
                                data-test="email-password-reset-link-button"
                            >
                                {processing && <Spinner />}
                                Email password reset link
                            </Button>
                        </div>

                        <div className="border-t border-[#e4dfd7] pt-5 text-center text-xs text-[#17263b]/70">
                            Or, return to{' '}
                            <TextLink
                                href={login()}
                                className="font-medium text-[#7d2838] transition-colors hover:text-[#67202e] hover:underline"
                            >
                                sign in
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Reset your password',
    description: 'Enter your email address to receive a secure password reset link.',
};
