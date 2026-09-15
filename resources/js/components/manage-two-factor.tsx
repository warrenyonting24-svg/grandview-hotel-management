import { Form } from '@inertiajs/react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { disable, enable, resend, verify } from '@/routes/two-factor';

export type Props = {
    canManageTwoFactor?: boolean;
    twoFactorEnabled?: boolean;
    securityOtpAction?: string;
};

export default function ManageTwoFactor({
    canManageTwoFactor = false,
    twoFactorEnabled = false,
    securityOtpAction,
}: Props) {
    if (!canManageTwoFactor) {
        return null;
    }

    const pendingChange = securityOtpAction === 'enable_two_factor' || securityOtpAction === 'disable_two_factor';

    return (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <Heading
                variant="small"
                title="Two-step verification"
                description="Protect sign-in with a verification code sent to your verified email address."
            />

            {pendingChange ? (
                <Form {...verify.form()} className="max-w-sm space-y-4" resetOnError>
                    {({ errors, processing }) => (
                        <>
                            <p className="text-sm leading-relaxed text-muted-foreground">
                                Enter the six-digit code sent to your email address.
                            </p>
                            <Input
                                name="code"
                                inputMode="numeric"
                                maxLength={6}
                                autoComplete="one-time-code"
                                autoFocus
                                className="bg-brand-ivory"
                            />
                            <InputError message={errors.code} />
                            <div className="flex flex-wrap gap-3">
                                <Button disabled={processing}>Verify code</Button>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    formAction={resend.url()}
                                    formMethod="post"
                                    disabled={processing}
                                >
                                    Resend code
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            ) : (
                <div className="space-y-4">
                    <div className="flex items-center gap-3">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                            Status
                        </span>
                        <span
                            className={
                                twoFactorEnabled
                                    ? 'inline-flex rounded-full border border-[#D5E7D8] bg-[#F1F9F1] px-2.5 py-1 text-xs font-medium text-[#1E5E2D]'
                                    : 'inline-flex rounded-full border border-[#E7D8BA] bg-[#F8F3E8] px-2.5 py-1 text-xs font-medium text-[#7A5B13]'
                            }
                        >
                            {twoFactorEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                    </div>

                    <Form {...(twoFactorEnabled ? disable.form() : enable.form())}>
                        {({ processing }) => (
                            <Button
                                variant={twoFactorEnabled ? 'outline' : 'default'}
                                disabled={processing}
                            >
                                {twoFactorEnabled
                                    ? 'Disable two-step verification'
                                    : 'Enable two-step verification'}
                            </Button>
                        )}
                    </Form>
                </div>
            )}
        </div>
    );
}
