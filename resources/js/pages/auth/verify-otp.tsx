import { Head, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Clock, Mail, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login } from '@/routes';
import { request } from '@/routes/password';
import otp from '@/routes/password/otp';

interface VerifyOtpProps {
    email: string;
    status?: string;
    cooldownSeconds?: number;
}

export default function VerifyOtp({ email, status, cooldownSeconds = 0 }: VerifyOtpProps) {
    const [countdown, setCountdown] = useState<number>(cooldownSeconds);
    const [resending, setResending] = useState<boolean>(false);
    const [resendStatus, setResendStatus] = useState<string | null>(null);

    const { data, setData, post, processing, errors, reset } = useForm<{
        email: string;
        code: string;
        resend?: string;
    }>({
        email: email,
        code: '',
    });

    // Handle resend cooldown countdown
    useEffect(() => {
        if (countdown <= 0) return;

        const timer = setInterval(() => {
            setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => clearInterval(timer);
    }, [countdown]);

    // Handle resend request
    const handleResend = (e: React.MouseEvent) => {
        e.preventDefault();
        if (countdown > 0 || resending) return;

        setResending(true);
        setResendStatus(null);

        router.post(
            otp.resend.url(),
            { email },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setCountdown(60);
                    reset('code');
                    setResendStatus('A new 6-digit code has been sent to your email.');
                },
                onFinish: () => {
                    setResending(false);
                },
            },
        );
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(otp.verify.url(), {
            preserveScroll: true,
        });
    };

    const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        // Only allow numbers and max 6 digits
        const numeric = e.target.value.replace(/\D/g, '').slice(0, 6);
        setData('code', numeric);
    };

    return (
        <>
            <Head title="Verify Security Code - Grandview Hotel & Suites" />

            {/* Email destination reminder */}
            <div className="mb-6 rounded-lg border border-border/80 bg-muted/40 p-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-2 font-medium text-foreground">
                    <Mail className="size-4 text-brand-burgundy dark:text-brand-gold-text shrink-0" />
                    <span>Authentication code dispatched to:</span>
                </div>
                <div className="mt-1 flex items-center justify-between pl-6">
                    <span className="font-semibold text-foreground truncate max-w-[220px]" title={email}>
                        {email}
                    </span>
                    <TextLink
                        href={request()}
                        className="text-xs text-brand-burgundy dark:text-brand-gold-text hover:underline shrink-0"
                    >
                        Change email
                    </TextLink>
                </div>
            </div>

            {/* Status messages */}
            {(status || resendStatus) && (
                <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {resendStatus ?? status}
                </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                <div className="grid gap-5">
                    <div className="grid gap-2">
                        <div className="flex items-center justify-between">
                            <Label
                                htmlFor="otp-code"
                                className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                            >
                                6-Digit Verification Code
                            </Label>
                            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Clock className="size-3" />
                                Valid for 5 minutes
                            </span>
                        </div>

                        <div className="relative">
                            <Input
                                id="otp-code"
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={6}
                                autoComplete="one-time-code"
                                autoFocus
                                required
                                value={data.code}
                                onChange={handleCodeChange}
                                placeholder="000000"
                                className="h-14 bg-card text-center text-2xl font-mono font-bold tracking-[0.6em] placeholder:tracking-[0.6em] placeholder:text-muted-foreground/30 focus:border-brand-burgundy dark:focus:border-brand-gold-text shadow-sm"
                                data-test="otp-input"
                            />
                        </div>

                        <InputError message={errors.code} />
                        {errors.resend && <InputError message={errors.resend} />}
                    </div>

                    <Button
                        type="submit"
                        className="mt-2 h-11 w-full text-sm font-medium"
                        loading={processing}
                        loadingText="Verifying code..."
                        disabled={processing || data.code.length !== 6}
                        data-test="verify-otp-button"
                    >
                        Verify Code
                    </Button>
                </div>

                {/* Resend section */}
                <div className="flex flex-col items-center justify-center gap-2 border-t border-border pt-5 text-center text-xs">
                    <p className="text-muted-foreground">Didn&apos;t receive the email? Check your spam folder or:</p>
                    {countdown > 0 ? (
                        <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
                            <Clock className="size-3.5 animate-pulse" />
                            <span>Resend code in {countdown}s</span>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={resending}
                            className="inline-flex items-center gap-1.5 font-medium text-brand-burgundy dark:text-brand-gold-text hover:underline cursor-pointer disabled:opacity-50"
                            data-test="resend-otp-button"
                        >
                            <RefreshCw className={`size-3.5 ${resending ? 'animate-spin' : ''}`} />
                            {resending ? 'Sending new code...' : 'Resend verification code'}
                        </button>
                    )}
                </div>

                {/* Return link */}
                <div className="text-center text-xs text-muted-foreground">
                    <TextLink
                        href={login()}
                        className="inline-flex items-center gap-1 font-medium text-brand-burgundy dark:text-brand-gold-text transition-colors hover:underline"
                    >
                        <ArrowLeft className="size-3.5" />
                        Return to sign in
                    </TextLink>
                </div>
            </form>
        </>
    );
}

VerifyOtp.layout = {
    title: 'Security Verification',
    description: 'Enter the 6-digit authentication code sent to your registered email.',
};
