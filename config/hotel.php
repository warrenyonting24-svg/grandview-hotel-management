<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Refund Approval Threshold (PHP)
    |--------------------------------------------------------------------------
    |
    | Refunds with amounts greater than this threshold require supervisor
    | or managerial authorization (the 'payment.refund_high_value' permission).
    | Standard Finance staff can process refunds up to this limit.
    |
    */
    'refund_approval_threshold' => (float) env('REFUND_APPROVAL_THRESHOLD', 10000.00),
];
