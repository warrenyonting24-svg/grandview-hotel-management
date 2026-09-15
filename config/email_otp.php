<?php

return [
    'expiration' => (int) env('EMAIL_OTP_EXPIRATION', 10),
    'max_attempts' => (int) env('EMAIL_OTP_MAX_ATTEMPTS', 5),
    'resend_limit' => (int) env('EMAIL_OTP_RESEND_LIMIT', 3),
];
