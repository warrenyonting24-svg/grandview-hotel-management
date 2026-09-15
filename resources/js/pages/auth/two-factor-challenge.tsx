import { Form, Head, setLayoutProps } from '@inertiajs/react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { resend, store } from '@/routes/two-factor/login';

type Props = { maskedEmail: string };

export default function TwoFactorChallenge({ maskedEmail }: Props) {
    const [code, setCode] = useState('');

    setLayoutProps({
        title: 'Two-step verification',
        description: `We sent a verification code to ${maskedEmail}.`,
    });

    return (
        <>
            <Head title="Two-step verification - Grandview Hotel & Suites" />
            <div className="space-y-6">
                <Form {...store.form()} className="space-y-4" resetOnError resetOnSuccess>
                    {({ errors, processing }) => (
                        <>
                            <div className="flex flex-col items-center justify-center space-y-3 text-center">
                                <InputOTP
                                    name="code"
                                    maxLength={6}
                                    value={code}
                                    onChange={setCode}
                                    disabled={processing}
                                    pattern={REGEXP_ONLY_DIGITS}
                                    autoFocus
                                >
                                    <InputOTPGroup>
                                        {Array.from({ length: 6 }, (_, index) => (
                                            <InputOTPSlot key={index} index={index} className="border-[#e4dfd7] text-[#17263b] focus-visible:border-[#7d2838]" />
                                        ))}
                                    </InputOTPGroup>
                                </InputOTP>
                                <InputError message={errors.code} />
                            </div>
                            <Button type="submit" className="h-11 w-full bg-[#7d2838] text-sm font-medium text-white shadow-none transition-colors hover:bg-[#67202e]" disabled={processing}>
                                Verify code
                            </Button>
                        </>
                    )}
                </Form>
                <Form {...resend.form()} className="text-center">
                    <button type="submit" className="text-xs font-medium text-[#7d2838] hover:underline">
                        Resend code
                    </button>
                </Form>
            </div>
        </>
    );
}
