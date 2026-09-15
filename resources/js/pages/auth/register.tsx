import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
};

export default function Register({ passwordRules }: Props) {
    return (
        <>
            <Head title="Create account - Grandview Hotel & Suites" />

            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-5">
                            {/* Full Name */}
                            <div className="grid gap-1.5">
                                <Label htmlFor="name" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                    Full name
                                </Label>
                                <Input
                                    id="name"
                                    type="text"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="name"
                                    name="name"
                                    placeholder="Enter your name"
                                    className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                                />
                                <InputError message={errors.name} />
                            </div>

                            {/* Email */}
                            <div className="grid gap-1.5">
                                <Label htmlFor="email" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                    Email address
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    required
                                    tabIndex={2}
                                    autoComplete="email"
                                    name="email"
                                    placeholder="email@example.com"
                                    className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                                />
                                <InputError message={errors.email} />
                            </div>

                            {/* Password */}
                            <div className="grid gap-1.5">
                                <Label htmlFor="password" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                    Password
                                </Label>
                                <PasswordInput
                                    id="password"
                                    required
                                    tabIndex={3}
                                    autoComplete="new-password"
                                    name="password"
                                    placeholder="••••••••"
                                    passwordrules={passwordRules}
                                    className="h-11 border-[#e4dfd7] bg-white text-sm text-[#17263b] placeholder:text-[#17263b]/40 focus-visible:border-[#7d2838] focus-visible:ring-1 focus-visible:ring-[#7d2838]"
                                />
                                <InputError message={errors.password} />
                            </div>

                            {/* Password Confirmation */}
                            <div className="grid gap-1.5">
                                <Label htmlFor="password_confirmation" className="text-xs font-semibold tracking-wider text-[#17263b]/70 uppercase">
                                    Confirm password
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    required
                                    tabIndex={4}
                                    autoComplete="new-password"
                                    name="password_confirmation"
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
                                tabIndex={5}
                                disabled={processing}
                                data-test="register-user-button"
                            >
                                {processing && <Spinner />}
                                Create account
                            </Button>
                        </div>

                        <div className="border-t border-[#e4dfd7] pt-5 text-center text-xs text-[#17263b]/70">
                            Already registered?{' '}
                            <TextLink
                                href={login()}
                                tabIndex={6}
                                className="font-medium text-[#7d2838] transition-colors hover:text-[#67202e] hover:underline"
                            >
                                Sign in
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Create an account',
    description: 'Enter your details to register with Grandview Hotel & Suites.',
};
