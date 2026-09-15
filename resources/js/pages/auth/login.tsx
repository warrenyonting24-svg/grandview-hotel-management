import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    return (
        <>
            <Head title="Sign in - Grandview Hotel & Suites" />

            <PasskeyVerify />

            {status && (
                <div className="mb-6 border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {status}
                </div>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-5">
                            {/* Email */}
                            <div className="grid gap-1.5">
                                <Label htmlFor="email" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                    Email address
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="email"
                                    placeholder="email@example.com"
                                    className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                                />
                                <InputError message={errors.email} />
                            </div>

                            {/* Password */}
                            <div className="grid gap-1.5">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="password" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                        Password
                                    </Label>
                                    {canResetPassword && (
                                        <TextLink
                                            href={request()}
                                            className="text-xs font-medium text-[#7d2838] transition-colors hover:text-[#67202e] hover:underline"
                                            tabIndex={5}
                                        >
                                            Forgot password?
                                        </TextLink>
                                    )}
                                </div>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                                />
                                <InputError message={errors.password} />
                            </div>

                            {/* Remember me */}
                            <div className="flex items-center space-x-2.5 pt-1">
                                <Checkbox
                                    id="remember"
                                    name="remember"
                                    tabIndex={3}
                                    className="border-[#e4dfd7] data-[state=checked]:bg-[#7d2838] data-[state=checked]:border-[#7d2838]"
                                />
                                <Label htmlFor="remember" className="text-xs font-normal text-[#17263b]/75 cursor-pointer">
                                    Remember this device
                                </Label>
                            </div>

                            {/* Submit */}
                            <Button
                                type="submit"
                                className="mt-3 h-11 w-full bg-[#7d2838] text-sm font-medium text-white shadow-none transition-colors hover:bg-[#67202e]"
                                tabIndex={4}
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                Sign in
                            </Button>
                        </div>

                        <div className="border-t border-[#e4dfd7] pt-5 text-center text-xs text-[#17263b]/70">
                            Don&apos;t have an account?{' '}
                            <TextLink
                                href={register()}
                                tabIndex={6}
                                className="font-medium text-[#7d2838] transition-colors hover:text-[#67202e] hover:underline"
                            >
                                Register here
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Login.layout = {
    title: 'Welcome to Grandview',
    description: 'Sign in to continue',
};
