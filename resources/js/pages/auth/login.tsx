import { Form, Head } from '@inertiajs/react';
import { useGrandviewLoading } from '@/components/grandview-loading-provider';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    const { showLoader } = useGrandviewLoading();
    return (
        <>
            <Head title="Sign in - Grandview Hotel & Suites" />

            {status && (
                <div className="mb-6 border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {status}
                </div>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                onSuccess={() => {
                    showLoader('Signing in...', 'Preparing your Grandview experience...');
                }}
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-5">
                            {/* Email */}
                            <div className="grid gap-1.5">
                                <Label htmlFor="email" className="text-xs font-semibold tracking-wider text-foreground/80 uppercase">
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
                                    className="h-11"
                                />
                                <InputError message={errors.email} />
                            </div>

                            {/* Password */}
                            <div className="grid gap-1.5">
                                <Label htmlFor="password" className="text-xs font-semibold tracking-wider text-foreground/80 uppercase">
                                    Password
                                </Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    className="h-11"
                                />
                                <InputError message={errors.password} />
                                {canResetPassword && (
                                    <div className="flex justify-end pt-0.5">
                                        <TextLink
                                            href={request()}
                                            className="text-xs font-medium text-brand-burgundy dark:text-brand-gold-text transition-colors hover:underline"
                                            tabIndex={5}
                                        >
                                            Forgot password?
                                        </TextLink>
                                    </div>
                                )}
                            </div>

                            {/* Remember me */}
                            <div className="flex items-center space-x-2.5 pt-1">
                                <Checkbox
                                    id="remember"
                                    name="remember"
                                    tabIndex={3}
                                />
                                <Label htmlFor="remember" className="text-xs font-normal text-muted-foreground cursor-pointer">
                                    Remember this device
                                </Label>
                            </div>

                            {/* Submit */}
                            <Button
                                type="submit"
                                variant="default"
                                className="mt-3 h-11 w-full text-sm font-medium"
                                tabIndex={4}
                                loading={processing}
                                loadingText="Signing in..."
                                disabled={processing}
                                data-test="login-button"
                            >
                                Sign in
                            </Button>
                        </div>

                        <div className="border-t border-border pt-5 text-center text-xs text-muted-foreground">
                            Don&apos;t have an account?{' '}
                            <TextLink
                                href={register()}
                                tabIndex={6}
                                className="font-medium text-brand-burgundy dark:text-brand-gold-text transition-colors hover:underline"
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
