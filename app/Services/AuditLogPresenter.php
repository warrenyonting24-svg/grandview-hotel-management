<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Support\Str;

class AuditLogPresenter
{
    /**
     * Categories mapping with prefixes and human labels.
     *
     * @var array<string, array{key: string, label: string, prefixes: list<string>}>
     */
    public const CATEGORIES = [
        'reservations' => [
            'key' => 'reservations',
            'label' => 'Reservations & Front Desk',
            'prefixes' => ['reservations.', 'reservation.', 'booking.', 'checkin.', 'checkout.', 'guests.'],
        ],
        'payments' => [
            'key' => 'payments',
            'label' => 'Payments & Finance',
            'prefixes' => ['payment.', 'payments.', 'cash.', 'cash_reconciliation.', 'folio.'],
        ],
        'staff_security' => [
            'key' => 'staff_security',
            'label' => 'Staff, Roles & Security',
            'prefixes' => ['auth.', 'security.', 'staff.', 'role.', 'roles.', 'account.', 'profile.', 'password.'],
        ],
        'rooms' => [
            'key' => 'rooms',
            'label' => 'Room Operations',
            'prefixes' => ['room_move.', 'rooms.', 'housekeeping.'],
        ],
        'operations' => [
            'key' => 'operations',
            'label' => 'System & Operations',
            'prefixes' => ['night_audit.', 'system.', 'reports.'],
        ],
    ];

    /**
     * Human-readable action titles.
     *
     * @var array<string, string>
     */
    public const ACTION_TITLES = [
        'payment.verified' => 'Payment Verified',
        'payment.verify' => 'Payment Verified',
        'payment.rejected' => 'Payment Rejected',
        'payment.reject' => 'Payment Rejected',
        'payment.submitted' => 'Payment Submitted',
        'payment.recorded' => 'Payment Recorded',
        'payments.create' => 'Payment Processed',
        'payment.refund' => 'Payment Refunded',
        'payment.refunded' => 'Payment Refunded',
        'payment.voided' => 'Payment Voided',
        'cash.reconciliation.submitted' => 'Cash Shift Reconciliation Submitted',
        'cash_reconciliation.submitted' => 'Cash Shift Reconciliation Submitted',
        'cash.reconciliation.updated' => 'Cash Shift Reconciliation Updated',
        'cash.reviewed' => 'Cash Reconciliation Reviewed',
        'cash.approved' => 'Cash Reconciliation Finalized',
        'cash.reconciled' => 'Cash Shift Reconciled',
        'folio.charge' => 'Incidental Folio Charge Posted',
        'booking.created' => 'Reservation Created',
        'reservations.create' => 'Reservation Created',
        'reservation.created' => 'Reservation Created',
        'reservation.approved' => 'Reservation Confirmed',
        'reservations.confirm' => 'Reservation Confirmed',
        'reservation.cancelled' => 'Reservation Cancelled',
        'reservations.cancel' => 'Reservation Cancelled',
        'reservations.update' => 'Reservation Details Updated',
        'checkin.perform' => 'Guest Checked In',
        'checkout.perform' => 'Guest Checked Out',
        'room_move.perform' => 'Room Reassigned',
        'rooms.status_update' => 'Room Status Changed',
        'housekeeping.inspect' => 'Room Housekeeping Inspected',
        'guests.merge' => 'Guest Profiles Consolidated',
        'night_audit.run' => 'Night Audit Completed',
        'reports.financial' => 'Financial Report Generated',
        'system.backup' => 'System Database Backup',
        'auth.login' => 'Staff Signed In',
        'account.created' => 'New Account Registered',
        'auth.password_reset_otp_requested' => 'Password Reset Requested',
        'auth.password_reset_otp_verified' => 'Reset Code Verified',
        'auth.password_reset' => 'Password Reset Completed',
        'auth.email_verification_otp_sent' => 'Email Verification Code Sent',
        'auth.email_verified' => 'Email Address Verified',
        'security.password_changed' => 'Password Changed',
        'security.admin_consolidation' => 'Administrative Access Reconfigured',
        'staff.created' => 'Staff Member Created',
        'staff.updated' => 'Staff Profile Updated',
        'staff.deleted' => 'Staff Account Removed',
        'staff.status_toggled' => 'Staff Status Toggled',
        'role.created' => 'Security Role Created',
        'role.updated' => 'Security Role Permissions Updated',
        'roles.assign' => 'Staff Role Assigned',
        'role.deleted' => 'Security Role Removed',
        'profile.updated' => 'Profile Updated',
        'profile.deleted' => 'Profile Deleted',
    ];

    /**
     * Map field keys to human-readable names.
     *
     * @var array<string, string>
     */
    public const FIELD_LABELS = [
        'name' => 'Full Name',
        'email' => 'Email Address',
        'role' => 'Assigned Role',
        'status' => 'Status',
        'is_active' => 'Account Status',
        'permissions' => 'Permissions',
        'verified_at' => 'Verification Date & Time',
        'verified_by' => 'Verified By',
        'amount' => 'Amount',
        'payment_method' => 'Payment Method',
        'reference_number' => 'Reference Number',
        'room_id' => 'Room Assigned',
        'room_number' => 'Room Number',
        'check_in_date' => 'Check-in Date',
        'check_out_date' => 'Check-out Date',
        'notes' => 'Notes',
        'shift' => 'Shift Period',
        'declared_cash' => 'Declared Cash',
        'system_cash' => 'System Cash',
        'variance' => 'Cash Variance',
    ];

    /**
     * Role friendly labels.
     *
     * @var array<string, string>
     */
    public const ROLE_LABELS = [
        'administrator' => 'Administrator',
        'reservation_staff' => 'Reservation Staff',
        'customer' => 'Customer',
        'super_admin' => 'Super Administrator (Legacy)',
        'admin' => 'Administrator (Legacy)',
        'front_desk' => 'Front Desk (Legacy)',
        'finance' => 'Finance / Accounting (Legacy)',
        'manager' => 'Hotel Manager (Legacy)',
        'housekeeping' => 'Housekeeping (Legacy)',
    ];

    /**
     * Present a single audit log record into a human-friendly format.
     *
     * @return array<string, mixed>
     */
    public static function present(AuditLog $log): array
    {
        $humanAction = self::getHumanAction($log->action);
        $category = self::getCategory($log->action);
        $result = self::getResult($log);
        $affectedRecord = self::getAffectedRecord($log);
        $formattedChanges = self::getFormattedChanges($log->old_values, $log->new_values);
        $formattedMetadata = self::getFormattedMetadata($log->metadata);

        return [
            'id' => $log->id,
            'user_id' => $log->user_id,
            'action' => $log->action,
            'auditable_type' => $log->auditable_type,
            'auditable_id' => $log->auditable_id,
            'description' => $log->description,
            'old_values' => $log->old_values,
            'new_values' => $log->new_values,
            'metadata' => $log->metadata,
            'ip_address' => $log->ip_address,
            'user_agent' => $log->user_agent,
            'created_at' => $log->created_at?->toISOString() ?? (string) $log->created_at,
            'user' => $log->user ? (function () use ($log) {
                $roleRaw = $log->user->role;
                $roleStr = $roleRaw instanceof \BackedEnum ? $roleRaw->value : (string) $roleRaw;

                return [
                    'id' => $log->user->id,
                    'name' => $log->user->name,
                    'email' => $log->user->email,
                    'role' => $roleStr,
                    'role_label' => self::ROLE_LABELS[$roleStr] ?? ucfirst(str_replace('_', ' ', $roleStr ?: 'user')),
                ];
            })() : null,

            // Enriched presentation fields
            'human_action' => $humanAction,
            'category_key' => $category['key'],
            'category_label' => $category['label'],
            'affected_record' => $affectedRecord,
            'human_description' => self::getHumanDescription($log, $humanAction, $affectedRecord),
            'result' => $result['status'],
            'result_label' => $result['label'],
            'formatted_changes' => $formattedChanges,
            'formatted_metadata' => $formattedMetadata,
        ];
    }

    /**
     * Convert technical action slug to a human title.
     */
    public static function getHumanAction(string $action): string
    {
        if (isset(self::ACTION_TITLES[$action])) {
            return self::ACTION_TITLES[$action];
        }

        // Safe conversion for unknown actions: e.g. "guest.check_in" -> "Guest: Check In"
        $parts = explode('.', $action);
        $formattedParts = array_map(function ($part) {
            return Str::headline($part);
        }, $parts);

        return implode(' — ', $formattedParts);
    }

    /**
     * Get category key and label for an action.
     *
     * @return array{key: string, label: string}
     */
    public static function getCategory(string $action): array
    {
        foreach (self::CATEGORIES as $key => $config) {
            foreach ($config['prefixes'] as $prefix) {
                if (str_starts_with($action, $prefix)) {
                    return [
                        'key' => $key,
                        'label' => $config['label'],
                    ];
                }
            }
        }

        return [
            'key' => 'general',
            'label' => 'General Operations',
        ];
    }

    /**
     * Determine outcome result: success, failed, pending, or info.
     *
     * @return array{status: 'success'|'failed'|'pending'|'info', label: string}
     */
    public static function getResult(AuditLog $log): array
    {
        $statusValue = null;

        if (is_array($log->new_values) && isset($log->new_values['status'])) {
            $statusValue = strtolower((string) $log->new_values['status']);
        } elseif (is_array($log->metadata) && isset($log->metadata['status'])) {
            $statusValue = strtolower((string) $log->metadata['status']);
        }

        if ($statusValue) {
            if (in_array($statusValue, ['verified', 'approved', 'paid', 'confirmed', 'completed', 'active', 'clean', 'success'])) {
                return ['status' => 'success', 'label' => 'Success'];
            }
            if (in_array($statusValue, ['rejected', 'cancelled', 'voided', 'failed', 'locked', 'discrepancy', 'inactive'])) {
                return ['status' => 'failed', 'label' => 'Failed / Flagged'];
            }
            if (in_array($statusValue, ['pending', 'review', 'draft', 'submitted', 'in_progress'])) {
                return ['status' => 'pending', 'label' => 'Pending Review'];
            }
        }

        // Action-based inference
        $action = strtolower($log->action);

        if (Str::contains($action, ['reject', 'cancel', 'void', 'failed', 'locked', 'delete'])) {
            return ['status' => 'failed', 'label' => 'Failed / Flagged'];
        }

        if (Str::contains($action, ['pending', 'draft', 'submitted', 'otp_requested', 'review'])) {
            return ['status' => 'pending', 'label' => 'Pending'];
        }

        return ['status' => 'success', 'label' => 'Success'];
    }

    /**
     * Format the affected record into a human-readable title and reference.
     *
     * @return array{label: string, type: string, reference: string|null}
     */
    public static function getAffectedRecord(AuditLog $log): array
    {
        $desc = (string) ($log->description ?? '');
        $type = 'System Operation';
        $reference = null;

        // Try extracting references from description
        if (preg_match('/(PAY-[0-9A-Z]+)/i', $desc, $m)) {
            $reference = strtoupper($m[1]);
        } elseif (preg_match('/(RES-[0-9A-Z]+|RSV-[0-9A-Z]+)/i', $desc, $m)) {
            $reference = strtoupper($m[1]);
        } elseif (preg_match('/(CR-[0-9A-Z-]+)/i', $desc, $m)) {
            $reference = strtoupper($m[1]);
        } elseif (preg_match('/Room\s+([0-9A-Z]+|Suite\s+[0-9A-Z]+)/i', $desc, $m)) {
            $reference = 'Room '.$m[1];
        }

        $auditableType = $log->auditable_type;

        if ($auditableType) {
            $className = class_basename($auditableType);

            switch ($className) {
                case 'PaymentVerification':
                case 'Payment':
                    $type = 'Payment';
                    if (! $reference && $log->auditable_id) {
                        $reference = 'PAY-'.str_pad((string) $log->auditable_id, 6, '0', STR_PAD_LEFT);
                    }
                    break;

                case 'Reservation':
                    $type = 'Reservation';
                    if (! $reference && $log->auditable_id) {
                        $reference = 'RES-'.str_pad((string) $log->auditable_id, 5, '0', STR_PAD_LEFT);
                    }
                    break;

                case 'User':
                    $type = 'Staff / User Account';
                    if (preg_match('/User\s+([A-Za-z\s]+)\s+updated/i', $desc, $m)) {
                        $reference = trim($m[1]);
                    } elseif (preg_match('/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i', $desc, $m)) {
                        $reference = $m[1];
                    }
                    break;

                case 'Role':
                    $type = 'Security Role';
                    if (preg_match("/Role\s+'([^']+)'/i", $desc, $m)) {
                        $roleName = $m[1];
                        $reference = self::ROLE_LABELS[$roleName] ?? Str::headline($roleName);
                    }
                    break;

                case 'CashReconciliation':
                    $type = 'Cash Shift Reconciliation';
                    break;

                case 'Room':
                    $type = 'Room';
                    break;

                case 'RoomMove':
                    $type = 'Room Reassignment';
                    break;

                case 'FolioCharge':
                    $type = 'Guest Folio Charge';
                    break;

                case 'NightAudit':
                    $type = 'Night Audit Run';
                    break;

                case 'Guest':
                    $type = 'Guest Profile';
                    break;

                default:
                    $type = Str::headline($className);
                    break;
            }
        } else {
            // Null auditable_type
            if (Str::contains($log->action, 'backup')) {
                $type = 'System Backup';
            } elseif (Str::contains($log->action, 'reports')) {
                $type = 'Financial Report';
            } else {
                $type = 'Hotel Management System';
            }
        }

        $label = $reference ? "{$type}: {$reference}" : $type;

        return [
            'label' => $label,
            'type' => $type,
            'reference' => $reference,
        ];
    }

    /**
     * Provide a human-readable description sentence.
     *
     * @param  array{label: string, type: string, reference: string|null}  $affectedRecord
     */
    public static function getHumanDescription(AuditLog $log, string $humanAction, array $affectedRecord): string
    {
        $desc = trim((string) ($log->description ?? ''));

        if (! empty($desc)) {
            // Clean up internal class paths if any leaked into descriptions
            $desc = preg_replace('/App\\\\Models\\\\([A-Za-z0-9_]+)/', '$1', $desc);
            $desc = preg_replace('/Spatie\\\\Permission\\\\Models\\\\([A-Za-z0-9_]+)/', '$1', $desc);

            return $desc;
        }

        $userName = $log->user?->name ?? 'System Automated Process';

        return "{$userName} completed {$humanAction} on {$affectedRecord['label']}.";
    }

    /**
     * Format old vs new values into human-readable attribute changes.
     *
     * @param  array<string, mixed>|null  $oldValues
     * @param  array<string, mixed>|null  $newValues
     * @return list<array{field: string, label: string, old: string, new: string, type: string, added?: list<string>, removed?: list<string>}>
     */
    public static function getFormattedChanges(?array $oldValues, ?array $newValues): array
    {
        $old = $oldValues ?? [];
        $new = $newValues ?? [];

        $allKeys = array_unique(array_merge(array_keys($old), array_keys($new)));
        $changes = [];

        foreach ($allKeys as $key) {
            // Redact sensitive keys
            if (in_array(strtolower($key), AuditLog::$sensitiveAttributes, true)) {
                continue;
            }

            $oldVal = $old[$key] ?? null;
            $newVal = $new[$key] ?? null;

            // Handle permissions array diff
            if ($key === 'permissions' && (is_array($oldVal) || is_array($newVal))) {
                $oldList = is_array($oldVal) ? $oldVal : [];
                $newList = is_array($newVal) ? $newVal : [];

                $added = array_values(array_diff($newList, $oldList));
                $removed = array_values(array_diff($oldList, $newList));

                if (! empty($added) || ! empty($removed) || count($oldList) !== count($newList)) {
                    $addedCount = count($added);
                    $removedCount = count($removed);
                    $summaryParts = [];
                    if ($addedCount > 0) {
                        $summaryParts[] = "+{$addedCount} added";
                    }
                    if ($removedCount > 0) {
                        $summaryParts[] = "-{$removedCount} removed";
                    }
                    $summary = ! empty($summaryParts) ? ' ('.implode(', ', $summaryParts).')' : '';

                    $changes[] = [
                        'field' => $key,
                        'label' => self::FIELD_LABELS[$key] ?? Str::headline($key),
                        'old' => count($oldList).' permissions',
                        'new' => count($newList).' permissions'.$summary,
                        'type' => 'permissions',
                        'added' => $added,
                        'removed' => $removed,
                    ];
                }

                continue;
            }

            if ($oldVal === $newVal) {
                continue;
            }

            $changes[] = [
                'field' => $key,
                'label' => self::FIELD_LABELS[$key] ?? Str::headline($key),
                'old' => self::formatValue($key, $oldVal),
                'new' => self::formatValue($key, $newVal),
                'type' => 'standard',
            ];
        }

        return $changes;
    }

    /**
     * Format metadata key-values into readable cards.
     *
     * @param  array<string, mixed>|null  $metadata
     * @return list<array{field: string, label: string, value: string}>
     */
    public static function getFormattedMetadata(?array $metadata): array
    {
        if (! $metadata) {
            return [];
        }

        $formatted = [];
        foreach ($metadata as $key => $value) {
            if (in_array(strtolower($key), AuditLog::$sensitiveAttributes, true)) {
                continue;
            }

            $label = self::FIELD_LABELS[$key] ?? Str::headline($key);
            $formattedValue = self::formatValue($key, $value);

            $formatted[] = [
                'field' => $key,
                'label' => $label,
                'value' => $formattedValue,
            ];
        }

        return $formatted;
    }

    /**
     * Format a scalar or complex value into a clean human string.
     */
    protected static function formatValue(string $key, mixed $value): string
    {
        if ($value === null) {
            return '—';
        }

        if (is_bool($value)) {
            if ($key === 'is_active') {
                return $value ? 'Active' : 'Deactivated';
            }

            return $value ? 'Yes' : 'No';
        }

        if (is_array($value)) {
            return implode(', ', array_map(fn ($item) => is_scalar($item) ? (string) $item : json_encode($item), $value));
        }

        $strVal = (string) $value;

        if ($key === 'role' && isset(self::ROLE_LABELS[$strVal])) {
            return self::ROLE_LABELS[$strVal];
        }

        if ($key === 'shift') {
            return match (strtolower($strVal)) {
                'morning' => 'Morning Shift',
                'afternoon' => 'Afternoon Shift',
                'night' => 'Night Shift',
                'daily' => 'Daily Shift (Full Day)',
                default => Str::headline($strVal),
            };
        }

        if ($key === 'payment_method') {
            return match (strtolower($strVal)) {
                'card' => 'Credit / Debit Card',
                'gcash' => 'GCash',
                'maya' => 'Maya',
                'bank_transfer' => 'Bank Transfer',
                'cash' => 'Cash',
                'other' => 'Other Payment',
                default => Str::headline($strVal),
            };
        }

        if ($key === 'status') {
            return Str::headline($strVal);
        }

        if (in_array($key, [
            'amount',
            'declared_cash',
            'system_cash',
            'actual_cash',
            'opening_cash',
            'expected_cash',
            'cash_variance',
            'variance',
            'total_amount',
        ]) && is_numeric($strVal)) {
            return '₱'.number_format((float) $strVal, 2);
        }

        if (Str::contains($key, ['_at', 'date']) && strtotime($strVal)) {
            try {
                return date('M d, Y h:i A', strtotime($strVal));
            } catch (\Throwable) {
                return $strVal;
            }
        }

        return $strVal;
    }
}
