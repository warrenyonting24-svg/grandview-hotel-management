import type { AuditLog, FormattedChange, FormattedMetadata } from '@/types';

const ACTION_MAP: Record<string, string> = {
    'payment.verified': 'Payment Verified',
    'payment.verify': 'Payment Verified',
    'payment.rejected': 'Payment Rejected',
    'payment.reject': 'Payment Rejected',
    'payment.submitted': 'Payment Submitted',
    'payment.recorded': 'Payment Recorded',
    'payments.create': 'Payment Processed',
    'payment.refund': 'Payment Refunded',
    'payment.refunded': 'Payment Refunded',
    'payment.voided': 'Payment Voided',
    'cash.reconciliation.submitted': 'Cash Shift Reconciliation Submitted',
    'cash_reconciliation.submitted': 'Cash Shift Reconciliation Submitted',
    'cash.reconciliation.updated': 'Cash Shift Reconciliation Updated',
    'cash.reviewed': 'Cash Reconciliation Reviewed',
    'cash.approved': 'Cash Reconciliation Finalized',
    'cash.reconciled': 'Cash Shift Reconciled',
    'folio.charge': 'Incidental Folio Charge Posted',
    'booking.created': 'Reservation Created',
    'reservations.create': 'Reservation Created',
    'reservation.created': 'Reservation Created',
    'reservation.approved': 'Reservation Confirmed',
    'reservations.confirm': 'Reservation Confirmed',
    'reservation.cancelled': 'Reservation Cancelled',
    'reservations.cancel': 'Reservation Cancelled',
    'reservations.update': 'Reservation Updated',
    'checkin.perform': 'Guest Checked In',
    'checkout.perform': 'Guest Checked Out',
    'room_move.perform': 'Room Reassigned',
    'rooms.status_update': 'Room Status Changed',
    'housekeeping.inspect': 'Room Housekeeping Inspected',
    'guests.merge': 'Guest Profiles Consolidated',
    'night_audit.run': 'Night Audit Completed',
    'reports.financial': 'Financial Report Generated',
    'system.backup': 'System Database Backup',
    'auth.login': 'Staff Signed In',
    'account.created': 'New Account Registered',
    'auth.password_reset_otp_requested': 'Password Reset Requested',
    'auth.password_reset_otp_verified': 'Reset Code Verified',
    'auth.password_reset': 'Password Reset Completed',
    'auth.email_verification_otp_sent': 'Verification Code Sent',
    'auth.email_verified': 'Email Address Verified',
    'security.password_changed': 'Account Password Changed',
    'security.admin_consolidation': 'Administrative Access Reconfigured',
    'staff.created': 'Staff Member Created',
    'staff.updated': 'Staff Profile Updated',
    'staff.deleted': 'Staff Account Removed',
    'staff.status_toggled': 'Staff Account Status Toggled',
    'role.created': 'Security Role Created',
    'role.updated': 'Security Role Permissions Updated',
    'roles.assign': 'Staff Role Assigned',
    'role.deleted': 'Security Role Removed',
    'profile.updated': 'Profile Updated',
    'profile.deleted': 'Profile Deleted',
};

const ROLE_LABELS: Record<string, string> = {
    super_admin: 'Super Administrator',
    admin: 'Administrator',
    front_desk: 'Front Desk',
    finance: 'Finance / Accounting',
    manager: 'Hotel Manager',
    housekeeping: 'Housekeeping',
    customer: 'Guest / Customer',
};

export function getHumanAction(log: AuditLog): string {
    if (log.human_action) {
        return log.human_action;
    }

    if (ACTION_MAP[log.action]) {
        return ACTION_MAP[log.action];
    }

    // Convert snake_case or dot notation to headline case
    return log.action
        .split(/[._]/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
}

export function getHumanDescription(log: AuditLog): string {
    if (log.human_description) {
        return log.human_description;
    }

    if (log.description) {
        // Strip out backend model paths if any exist
        return log.description
            .replace(/App\\Models\\([A-Za-z0-9_]+)/g, '$1')
            .replace(/Spatie\\Permission\\Models\\([A-Za-z0-9_]+)/g, '$1');
    }

    const actionTitle = getHumanAction(log);
    const actor = log.user?.name || 'System Automated Process';
    return `${actor} performed ${actionTitle}.`;
}

export function getAffectedRecord(log: AuditLog): { label: string; type: string; reference?: string | null } {
    if (log.affected_record) {
        return log.affected_record;
    }

    const desc = log.description || '';
    let reference: string | null = null;

    const payMatch = desc.match(/(PAY-[0-9A-Z]+)/i);
    const resMatch = desc.match(/(RES-[0-9A-Z]+|RSV-[0-9A-Z]+)/i);
    const crMatch = desc.match(/(CR-[0-9A-Z-]+)/i);
    const roomMatch = desc.match(/Room\s+([0-9A-Z]+|Suite\s+[0-9A-Z]+)/i);

    if (payMatch) reference = payMatch[1].toUpperCase();
    else if (resMatch) reference = resMatch[1].toUpperCase();
    else if (crMatch) reference = crMatch[1].toUpperCase();
    else if (roomMatch) reference = 'Room ' + roomMatch[1];

    let type = 'System Operation';
    if (log.auditable_type) {
        const simpleName = log.auditable_type.split('\\').pop() || '';
        switch (simpleName) {
            case 'PaymentVerification':
            case 'Payment':
                type = 'Payment';
                if (!reference && log.auditable_id) reference = `PAY-${String(log.auditable_id).padStart(6, '0')}`;
                break;
            case 'Reservation':
                type = 'Reservation';
                if (!reference && log.auditable_id) reference = `RES-${String(log.auditable_id).padStart(5, '0')}`;
                break;
            case 'User':
                type = 'Staff / User Account';
                break;
            case 'Role':
                type = 'Security Role';
                break;
            case 'CashReconciliation':
                type = 'Cash Shift Reconciliation';
                break;
            case 'Room':
                type = 'Room';
                break;
            case 'NightAudit':
                type = 'Night Audit';
                break;
            default:
                type = simpleName;
                break;
        }
    } else {
        if (log.action.includes('backup')) type = 'System Backup';
        else if (log.action.includes('reports')) type = 'Financial Report';
        else type = 'Hotel Operations';
    }

    return {
        label: reference ? `${type}: ${reference}` : type,
        type,
        reference,
    };
}

export function getResultInfo(log: AuditLog): {
    status: 'success' | 'failed' | 'pending' | 'info';
    label: string;
} {
    if (log.result && log.result_label) {
        return {
            status: log.result,
            label: log.result_label,
        };
    }

    const action = log.action.toLowerCase();
    if (action.includes('reject') || action.includes('cancel') || action.includes('fail') || action.includes('void') || action.includes('delete')) {
        return { status: 'failed', label: 'Failed / Flagged' };
    }
    if (action.includes('pending') || action.includes('submit') || action.includes('draft') || action.includes('otp_requested')) {
        return { status: 'pending', label: 'Pending Review' };
    }
    return { status: 'success', label: 'Success' };
}

export function getFormattedRole(role?: string | null): string {
    if (!role) return 'Staff Member';
    return ROLE_LABELS[role] || role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
