import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
    passwordRules: string;
};

export default function ResetPassword({ token, email, passwordRules }: Props) {
    return (
        <>
            <Head title="Reset password - Grandview Hotel & Suites" />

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
                            <Label htmlFor="email" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                Email address
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={email}
                                readOnly
                                className="h-11 border-[#e4dfd7] bg-[#f5f2eb]/60 text-sm text-[#17263b]/70 cursor-not-allowed"
                            />
                            <InputError message={errors.email} />
                        </div>

                        {/* New Password */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="password" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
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
                                className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                            />
                            <InputError message={errors.password} />
                        </div>

                        {/* Confirm Password */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="password_confirmation" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                Confirm password
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                autoComplete="new-password"
                                required
                                placeholder="••••••••"
                                passwordrules={passwordRules}
                                className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                            />
                            <InputError message={errors.password_confirmation} />
                        </div>

                        {/* Submit */}
                        <Button
                            type="submit"
                            className="mt-3 h-11 w-full bg-[#7d2838] text-sm font-medium text-white shadow-none transition-colors hover:bg-[#67202e]"
                            disabled={processing}
                            data-test="reset-password-button"
                        >
                            {processing && <Spinner />}
                            Reset password
                        </Button>
                    </div>
                )}
            </Form>
        </>
    );
}

ResetPassword.layout = {
    title: 'Create new password',
    description: 'Please enter your new password below.',
};
