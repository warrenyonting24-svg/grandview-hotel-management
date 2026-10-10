import { Head, router, useForm } from '@inertiajs/react';
import { Clock, LogOut, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { logout } from '@/routes';
import verificationOtp from '@/routes/verification/otp';

interface VerifyEmailProps {
    email?: string;
    maskedEmail?: string;
    status?: string;
    cooldownSeconds?: number;
}

export default function VerifyEmail({
    email,
    maskedEmail,
    status,
    cooldownSeconds = 0,
}: VerifyEmailProps) {
    const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
    const [countdown, setCountdown] = useState<number>(cooldownSeconds);
    const [resending, setResending] = useState<boolean>(false);
    const [resendStatus, setResendStatus] = useState<string | null>(null);
    const [resendError, setResendError] = useState<string | null>(null);

    const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

    const { data, setData, post, processing, errors, setError, clearErrors } = useForm<{
        code: string;
    }>({
        code: '',
    });

    // Handle initial auto-focus on the first digit input
    useEffect(() => {
        const timer = setTimeout(() => {
            inputRefs.current[0]?.focus();
        }, 100);

        return () => clearTimeout(timer);
    }, []);

    // Countdown interval for resend cooldown
    useEffect(() => {
        if (countdown <= 0) return;

        const timer = setInterval(() => {
            setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => clearInterval(timer);
    }, [countdown]);

    // Format remaining seconds into mm:ss (e.g. 00:45)
    const formatCooldown = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // Handle digit input change
    const handleDigitChange = (index: number, value: string) => {
        clearErrors('code');
        setResendError(null);

        // Only accept numbers
        const cleanValue = value.replace(/\D/g, '');

        if (!cleanValue) {
            const nextDigits = [...digits];
            nextDigits[index] = '';
            setDigits(nextDigits);
            return;
        }

        // If multiple characters entered or pasted into a single box
        if (cleanValue.length > 1) {
            handlePastedCode(cleanValue, index);
            return;
        }

        const nextDigits = [...digits];
        nextDigits[index] = cleanValue;
        setDigits(nextDigits);

        // Move focus to next input if digit entered
        if (index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    // Handle key navigation (Backspace, Left/Right arrow keys)
    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace') {
            if (!digits[index] && index > 0) {
                // Focus previous and clear it
                e.preventDefault();
                const nextDigits = [...digits];
                nextDigits[index - 1] = '';
                setDigits(nextDigits);
                inputRefs.current[index - 1]?.focus();
            } else {
                const nextDigits = [...digits];
                nextDigits[index] = '';
                setDigits(nextDigits);
            }
        } else if (e.key === 'ArrowLeft' && index > 0) {
            e.preventDefault();
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 5) {
            e.preventDefault();
            inputRefs.current[index + 1]?.focus();
        }
    };

    // Distribute pasted 6-digit code
    const handlePastedCode = (pastedText: string, startIndex = 0) => {
        const numbers = pastedText.replace(/\D/g, '').slice(0, 6);
        if (!numbers) return;

        const nextDigits = [...digits];
        for (let i = 0; i < numbers.length && startIndex + i < 6; i++) {
            nextDigits[startIndex + i] = numbers[i];
        }

        setDigits(nextDigits);

        const nextFocusIndex = Math.min(5, startIndex + numbers.length);
        inputRefs.current[nextFocusIndex]?.focus();
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, index: number) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text');
        handlePastedCode(pastedData, index);
    };

    // Submission handler
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const fullCode = digits.join('');

        if (fullCode.length !== 6) {
            setError('code', 'Please enter all 6 digits of the verification code.');
            return;
        }

        clearErrors();

        router.post(
            verificationOtp.verify.url(),
            { code: fullCode },
            {
                preserveScroll: true,
                onError: (errs) => {
                    if (errs.code) {
                        setError('code', errs.code);
                    }
                    inputRefs.current[0]?.focus();
                },
            },
        );
    };

    // Resend handler
    const handleResend = (e: React.MouseEvent) => {
        e.preventDefault();
        if (countdown > 0 || resending) return;

        setResending(true);
        setResendStatus(null);
        setResendError(null);
        clearErrors();

        router.post(
            verificationOtp.resend.url(),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setCountdown(60);
                    setDigits(['', '', '', '', '', '']);
                    setResendStatus('A new 6-digit verification code has been dispatched to your email.');
                    inputRefs.current[0]?.focus();
                },
                onError: (errs) => {
                    if (errs.resend) {
                        setResendError(errs.resend);
                    } else {
                        setResendError('Unable to resend verification code. Please try again shortly.');
                    }
                },
                onFinish: () => {
                    setResending(false);
                },
            },
        );
    };

    const isCodeComplete = digits.every((d) => d !== '');

    return (
        <>
            <Head title="Verify your email - Grandview Hotel & Suites" />

            {/* Email destination notification box */}
            <div className="mb-6 rounded-xl border border-border/70 bg-card/60 p-4 text-xs shadow-xs backdrop-blur-xs">
                <div className="flex items-center gap-2 font-medium text-foreground">
                    <Mail className="size-4 shrink-0 text-brand-burgundy dark:text-brand-gold-text" />
                    <span>Verification code sent to:</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between pl-6 text-muted-foreground">
                    <span
                        className="truncate font-mono font-medium text-foreground text-sm tracking-wide"
                        title={email}
                    >
                        {maskedEmail || email || 'your registered email'}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground shrink-0">
                        <ShieldCheck className="size-3 text-emerald-600 dark:text-emerald-400" />
                        Confidential
                    </span>
                </div>
            </div>

            {/* Status alerts */}
            {(status || resendStatus) && (
                <div
                    role="status"
                    className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-center text-xs font-medium text-emerald-900 shadow-2xs dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                    {resendStatus ?? (status === 'verification-link-sent'
                        ? 'A new verification code has been dispatched to your email address.'
                        : status)}
                </div>
            )}

            {/* Resend error alert */}
            {resendError && (
                <div
                    role="alert"
                    className="mb-5 rounded-lg border border-red-200 bg-red-50/90 px-4 py-3 text-center text-xs font-medium text-red-900 shadow-2xs dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300"
                >
                    {resendError}
                </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
                <div className="grid gap-4">
                    <div className="flex items-center justify-between">
                        <label
                            htmlFor="otp-digit-0"
                            className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                        >
                            6-Digit Verification Code
                        </label>
                        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Clock className="size-3 shrink-0" />
                            Valid for 5 minutes
                        </span>
                    </div>

                    {/* Six individual accessible digit input slots */}
                    <div
                        className="flex items-center justify-between gap-1.5 sm:gap-2.5"
                        role="group"
                        aria-label="6-digit verification code"
                    >
                        {digits.map((digit, index) => (
                            <input
                                key={index}
                                id={`otp-digit-${index}`}
                                ref={(el) => {
                                    inputRefs.current[index] = el;
                                }}
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={1}
                                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                                aria-label={`Digit ${index + 1} of 6`}
                                value={digit}
                                onChange={(e) => handleDigitChange(index, e.target.value)}
                                onKeyDown={(e) => handleKeyDown(index, e)}
                                onPaste={(e) => handlePaste(e, index)}
                                disabled={processing}
                                className={`size-11 sm:size-12 rounded-lg border bg-card text-center font-mono text-xl sm:text-2xl font-bold text-foreground shadow-2xs transition-all focus:outline-hidden focus:ring-2 disabled:opacity-50 ${
                                    errors.code
                                        ? 'border-destructive focus:border-destructive focus:ring-destructive/30'
                                        : digit
                                          ? 'border-brand-burgundy/80 dark:border-brand-gold-text/80 focus:border-brand-burgundy dark:focus:border-brand-gold-text focus:ring-brand-burgundy/25 dark:focus:ring-brand-gold-text/25'
                                          : 'border-border/80 focus:border-brand-burgundy dark:focus:border-brand-gold-text focus:ring-brand-burgundy/25 dark:focus:ring-brand-gold-text/25'
                                }`}
                                data-test={`otp-digit-${index}`}
                            />
                        ))}
                    </div>

                    <InputError message={errors.code} className="text-center" />

                    <Button
                        type="submit"
                        loading={processing}
                        loadingText="Verifying email..."
                        disabled={processing || !isCodeComplete}
                        className="mt-2 h-11 w-full bg-brand-burgundy text-white font-medium text-sm transition-colors hover:bg-brand-burgundy/90 dark:bg-brand-burgundy dark:hover:bg-brand-burgundy/90 shadow-sm cursor-pointer disabled:cursor-not-allowed"
                        data-test="verify-email-button"
                    >
                        Verify email
                    </Button>
                </div>

                {/* Resend countdown & control */}
                <div className="flex flex-col items-center justify-center gap-2 border-t border-border/70 pt-5 text-center text-xs">
                    <p className="text-muted-foreground">
                        Didn&apos;t receive the code? Check your spam folder or:
                    </p>
                    {countdown > 0 ? (
                        <div
                            className="flex items-center gap-1.5 font-medium text-muted-foreground"
                            aria-live="polite"
                        >
                            <Clock className="size-3.5 animate-pulse text-brand-burgundy dark:text-brand-gold-text" />
                            <span>Resend code in {formatCooldown(countdown)}</span>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={resending}
                            className="inline-flex items-center gap-1.5 font-medium text-brand-burgundy transition-colors hover:underline dark:text-brand-gold-text cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            data-test="resend-code-button"
                        >
                            <RefreshCw className={`size-3.5 ${resending ? 'animate-spin' : ''}`} />
                            {resending ? 'Sending code...' : 'Resend code'}
                        </button>
                    )}
                </div>

                {/* Secondary action: Log out */}
                <div className="text-center text-xs">
                    <TextLink
                        href={logout()}
                        method="post"
                        as="button"
                        className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground hover:no-underline cursor-pointer"
                        data-test="logout-button"
                    >
                        <LogOut className="size-3.5" />
                        Log out
                    </TextLink>
                </div>
            </form>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Verify your email',
    description: 'Enter the 6-digit verification code we sent to your email address.',
};
