<?php

use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\Auth\EmailVerificationOtpController;
use App\Http\Controllers\Auth\PasswordResetOtpController;
use App\Http\Controllers\CashReconciliationController;
use App\Http\Controllers\CheckInOutController;
use App\Http\Controllers\CustomerBookingController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FolioChargeController;
use App\Http\Controllers\FrontDeskController;
use App\Http\Controllers\GuestController;
use App\Http\Controllers\HousekeepingController;
use App\Http\Controllers\NightAuditController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PaymentVerificationController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\ReservationController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\RoomController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\UserController;
use App\Models\Room;
use App\Models\User;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    $rooms = Room::query()
        ->active()
        ->orderBy('price_per_night')
        ->get(['id', 'room_number', 'room_type', 'floor', 'capacity', 'price_per_night', 'status', 'description', 'image_path']);

    return Inertia::render('welcome', [
        'rooms' => $rooms,
    ]);
})->name('home');

Route::middleware('guest')->group(function () {
    Route::get('forgot-password', [PasswordResetOtpController::class, 'create'])->name('password.request');
    Route::post('forgot-password', [PasswordResetOtpController::class, 'sendOtp'])->name('password.email');
    Route::get('forgot-password/verify', [PasswordResetOtpController::class, 'showVerifyOtp'])->name('password.otp.show');
    Route::post('forgot-password/verify', [PasswordResetOtpController::class, 'verifyOtp'])->name('password.otp.verify');
    Route::post('forgot-password/resend', [PasswordResetOtpController::class, 'resendOtp'])->name('password.otp.resend');
    Route::get('reset-password/{token?}', [PasswordResetOtpController::class, 'showResetPassword'])->name('password.reset');
    Route::post('reset-password', [PasswordResetOtpController::class, 'resetPassword'])->name('password.update');
});

Route::middleware('auth')->group(function () {
    Route::get('email/verify', [EmailVerificationOtpController::class, 'show'])->name('verification.notice');
    Route::post('email/verify/otp', [EmailVerificationOtpController::class, 'verify'])->name('verification.otp.verify');
    Route::post('email/verify/resend', [EmailVerificationOtpController::class, 'resend'])->name('verification.otp.resend');
    Route::post('email/verification-notification', [EmailVerificationOtpController::class, 'resend'])->name('verification.send');
});

Route::middleware(['auth', 'verified'])->group(function () {
    // Shared Dashboard & Public/Staff Rooms list
    Route::middleware('role:super_admin,manager,front_desk,housekeeping,finance,reservations,admin,customer')->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
        Route::get('rooms', [RoomController::class, 'index'])->name('rooms.index');
    });

    // Customer / Online Guest Booking Portal
    Route::get('booking', [CustomerBookingController::class, 'create'])->name('customer.booking.create');
    Route::post('booking', [CustomerBookingController::class, 'store'])->name('customer.booking.store');
    Route::get('my-reservations', [CustomerBookingController::class, 'reservations'])->name('customer.reservations.index');
    Route::get('my-reservations/{reservation}', [CustomerBookingController::class, 'show'])->name('customer.reservations.show');
    Route::get('my-reservations/{reservation}/registration-card', [CustomerBookingController::class, 'registrationCard'])->name('customer.reservations.registration-card');
    Route::get('my-reservations/{reservation}/folio', [CustomerBookingController::class, 'folio'])->name('customer.reservations.folio');
    Route::post('my-reservations/{reservation}/payments', [CustomerBookingController::class, 'storePayment'])->name('customer.reservations.payments.store');
    Route::get('my-reservations/payments/{payment}/receipt', [CustomerBookingController::class, 'receipt'])->name('customer.payments.receipt');

    // Front Desk / Room Rack
    Route::get('front-desk', [FrontDeskController::class, 'index'])
        ->middleware('role:super_admin,admin,manager,front_desk')
        ->name('front-desk.index');

    // Check-in & Check-out
    Route::get('check-in-out', [CheckInOutController::class, 'index'])
        ->middleware('permission:checkin.perform')
        ->name('checkinout.index');
    Route::patch('check-in-out/{reservation}/check-in', [CheckInOutController::class, 'checkIn'])
        ->middleware('permission:checkin.perform')
        ->name('checkinout.checkin');
    Route::patch('check-in-out/{reservation}/check-out', [CheckInOutController::class, 'checkOut'])
        ->middleware('permission:checkout.perform')
        ->name('checkinout.checkout');

    // Reservations
    Route::get('reservations', [ReservationController::class, 'index'])
        ->middleware('permission:reservations.view')
        ->name('reservations.index');
    Route::get('reservations/create', [ReservationController::class, 'create'])
        ->middleware('permission:reservations.create')
        ->name('reservations.create');
    Route::post('reservations', [ReservationController::class, 'store'])
        ->middleware('permission:reservations.create')
        ->name('reservations.store');
    Route::get('reservations/{reservation}', [ReservationController::class, 'show'])
        ->middleware('permission:reservations.view')
        ->name('reservations.show');
    Route::get('reservations/{reservation}/edit', [ReservationController::class, 'edit'])
        ->middleware('permission:reservations.update')
        ->name('reservations.edit');
    Route::match(['put', 'patch'], 'reservations/{reservation}', [ReservationController::class, 'update'])
        ->middleware('permission:reservations.update')
        ->name('reservations.update');
    Route::patch('reservations/{reservation}/cancel', [ReservationController::class, 'cancel'])
        ->middleware('permission:reservations.cancel')
        ->name('reservations.cancel');
    Route::patch('reservations/{reservation}/approve', [ReservationController::class, 'approve'])
        ->middleware('permission:reservations.confirm')
        ->name('reservations.approve');
    Route::patch('reservations/{reservation}/no-show', [ReservationController::class, 'noShow'])
        ->middleware('permission:no_show.perform')
        ->name('reservations.no-show');
    Route::post('reservations/{reservation}/move-room', [ReservationController::class, 'moveRoom'])
        ->middleware('permission:room_move.perform')
        ->name('reservations.move-room');
    Route::get('reservations/{reservation}/registration-card', [ReservationController::class, 'registrationCard'])
        ->middleware('permission:documents.view')
        ->name('reservations.registration-card');
    Route::get('reservations/{reservation}/folio', [ReservationController::class, 'folio'])
        ->middleware('permission:folio.view')
        ->name('reservations.folio');
    Route::post('reservations/{reservation}/charges', [FolioChargeController::class, 'store'])
        ->middleware('permission:folio.charge')
        ->name('reservations.charges.store');

    // Guests / Guest CRM
    Route::get('guests', [GuestController::class, 'index'])
        ->middleware('permission:guests.view')
        ->name('guests.index');
    Route::get('guests/create', [GuestController::class, 'create'])
        ->middleware('permission:guests.create')
        ->name('guests.create');
    Route::post('guests', [GuestController::class, 'store'])
        ->middleware('permission:guests.create')
        ->name('guests.store');
    Route::get('guests/check-duplicate', [GuestController::class, 'checkDuplicate'])
        ->middleware('permission:guests.create')
        ->name('guests.check-duplicate');
    Route::get('guests/{guest}', [GuestController::class, 'show'])
        ->middleware('permission:guests.view')
        ->name('guests.show');
    Route::get('guests/{guest}/edit', [GuestController::class, 'edit'])
        ->middleware('permission:guests.update')
        ->name('guests.edit');
    Route::match(['put', 'patch'], 'guests/{guest}', [GuestController::class, 'update'])
        ->middleware('permission:guests.update')
        ->name('guests.update');
    Route::patch('guests/{guest}/stay-details', [GuestController::class, 'updateStayDetails'])
        ->name('guests.stay-details');
    Route::post('guests/{guest}/merge', [GuestController::class, 'merge'])
        ->middleware('permission:guests.merge')
        ->name('guests.merge');
    Route::patch('guests/{guest}/status', [GuestController::class, 'updateStatus'])
        ->middleware('role:super_admin')
        ->name('guests.status');

    // Housekeeping
    Route::get('housekeeping', [HousekeepingController::class, 'index'])
        ->middleware('permission:housekeeping.view')
        ->name('housekeeping.index');
    Route::patch('housekeeping/{room}/status', [HousekeepingController::class, 'updateStatus'])
        ->middleware('permission:housekeeping.status_update')
        ->name('housekeeping.status');

    // Payments & Folio Settlement
    Route::get('payments', [PaymentController::class, 'index'])
        ->middleware('permission:payment.view')
        ->name('payments.index');
    Route::get('payments/create', [PaymentController::class, 'create'])
        ->middleware('permission:payment.create')
        ->name('payments.create');
    Route::get('payments/search-reservations', [PaymentController::class, 'searchReservations'])
        ->middleware('permission:payment.create')
        ->name('payments.search-reservations');
    Route::post('payments', [PaymentController::class, 'store'])
        ->middleware('permission:payment.create')
        ->name('payments.store');
    Route::get('payments/{payment}', [PaymentController::class, 'show'])
        ->middleware('permission:payment.view')
        ->name('payments.show');
    Route::get('payments/{payment}/receipt', [PaymentController::class, 'receipt'])
        ->middleware('permission:documents.view')
        ->name('payments.receipt');
    Route::get('payments/{payment}/proof', [PaymentController::class, 'proof'])
        ->middleware('permission:payment.view')
        ->name('payments.proof');
    Route::post('payments/{payment}/refund', [PaymentController::class, 'refund'])
        ->middleware('permission:payment.refund')
        ->name('payments.refund');
    Route::post('payments/{payment}/void', [PaymentController::class, 'void'])
        ->middleware('permission:payment.refund')
        ->name('payments.void');
    Route::get('payments/export/csv', [PaymentController::class, 'export'])
        ->middleware('permission:payment.view')
        ->name('payments.export');

    // Cash Reconciliation & Daily Register
    Route::get('finance/reconciliations', [CashReconciliationController::class, 'index'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.index');
    Route::get('finance/reconciliations/period-data', [CashReconciliationController::class, 'periodData'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.period');
    Route::post('finance/reconciliations', [CashReconciliationController::class, 'store'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.store');
    Route::get('finance/reconciliations/export/csv', [CashReconciliationController::class, 'export'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.export');
    Route::get('finance/reconciliations/{reconciliation}', [CashReconciliationController::class, 'show'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.show');
    Route::put('finance/reconciliations/{reconciliation}', [CashReconciliationController::class, 'update'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.update');
    Route::post('finance/reconciliations/{reconciliation}/review', [CashReconciliationController::class, 'review'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.review');
    Route::post('finance/reconciliations/{reconciliation}/approve', [CashReconciliationController::class, 'approve'])
        ->middleware('permission:cash.reconcile')
        ->name('finance.reconciliations.approve');

    // Rooms Management
    Route::get('rooms/create', [RoomController::class, 'create'])
        ->middleware('permission:rooms.create')
        ->name('rooms.create');
    Route::post('rooms', [RoomController::class, 'store'])
        ->middleware('permission:rooms.create')
        ->name('rooms.store');
    Route::get('rooms/{room}/edit', [RoomController::class, 'edit'])
        ->middleware('permission:rooms.update')
        ->name('rooms.edit');
    Route::patch('rooms/{room}', [RoomController::class, 'update'])
        ->middleware('permission:rooms.update')
        ->name('rooms.update');

    // Reports
    Route::get('reports', [ReportsController::class, 'index'])
        ->middleware('permission:reports.view')
        ->name('reports.index');
    Route::get('reports/verifications', [ReportsController::class, 'verifications'])
        ->middleware('permission:reports.view')
        ->name('reports.verifications');
    Route::get('reports/verifications/export', [ReportsController::class, 'exportVerificationsExcel'])
        ->middleware('permission:reports.view')
        ->name('reports.verifications.export');

    // Payment Verifications
    Route::get('payment-verifications', [PaymentVerificationController::class, 'index'])
        ->middleware('permission:payment.verify')
        ->name('payment-verifications.index');
    Route::match(['post', 'patch'], 'payment-verifications/{verification}/approve', [PaymentVerificationController::class, 'approve'])
        ->middleware('permission:payment.verify')
        ->name('payment-verifications.approve');
    Route::match(['post', 'patch'], 'payment-verifications/{verification}/reject', [PaymentVerificationController::class, 'reject'])
        ->middleware('permission:payment.verify')
        ->name('payment-verifications.reject');

    // Audit / System History
    Route::get('audit-logs', [AuditLogController::class, 'index'])
        ->middleware('role:super_admin,admin,manager,finance')
        ->name('audit-logs.index');

    // Night Audit
    Route::get('night-audit', [NightAuditController::class, 'index'])
        ->middleware('permission:night_audit.view')
        ->name('night-audit.index');
    Route::get('night-audit/create', [NightAuditController::class, 'create'])
        ->middleware('permission:night_audit.run')
        ->name('night-audit.create');
    Route::post('night-audit', [NightAuditController::class, 'store'])
        ->middleware('permission:night_audit.run')
        ->name('night-audit.store');
    Route::get('night-audit/{nightAudit}', [NightAuditController::class, 'show'])
        ->middleware('permission:night_audit.view')
        ->name('night-audit.show');

    // Staff Administration / User Management CRUD
    Route::get('staff', [StaffController::class, 'index'])
        ->middleware('permission:staff.view')
        ->name('staff.index');
    Route::get('staff/create', [StaffController::class, 'create'])
        ->middleware('permission:staff.create')
        ->name('staff.create');
    Route::post('staff', [StaffController::class, 'store'])
        ->middleware('permission:staff.create')
        ->name('staff.store');
    Route::get('staff/{user}', [StaffController::class, 'show'])
        ->middleware('permission:staff.view')
        ->name('staff.show');
    Route::get('staff/{user}/edit', [StaffController::class, 'edit'])
        ->middleware('permission:staff.update')
        ->name('staff.edit');
    Route::match(['put', 'patch'], 'staff/{user}', [StaffController::class, 'update'])
        ->middleware('permission:staff.update')
        ->name('staff.update');
    Route::delete('staff/{user}', [StaffController::class, 'destroy'])
        ->middleware('permission:staff.delete')
        ->name('staff.destroy');
    Route::patch('staff/{user}/status', [StaffController::class, 'toggleStatus'])
        ->middleware('permission:staff.disable')
        ->name('staff.status');

    // User Management Standard Aliases (/users endpoints)
    Route::get('users', [UserController::class, 'index'])
        ->middleware('permission:staff.view')
        ->name('users.index');
    Route::get('users/create', [UserController::class, 'create'])
        ->middleware('permission:staff.create')
        ->name('users.create');
    Route::post('users', [UserController::class, 'store'])
        ->middleware('permission:staff.create')
        ->name('users.store');
    Route::get('users/{user}', [UserController::class, 'show'])
        ->middleware('permission:staff.view')
        ->name('users.show');
    Route::get('users/{user}/edit', [UserController::class, 'edit'])
        ->middleware('permission:staff.update')
        ->name('users.edit');
    Route::match(['put', 'patch'], 'users/{user}', [UserController::class, 'update'])
        ->middleware('permission:staff.update')
        ->name('users.update');
    Route::delete('users/{user}', [UserController::class, 'destroy'])
        ->middleware('permission:staff.delete')
        ->name('users.destroy');
    Route::patch('users/{user}/status', [UserController::class, 'toggleStatus'])
        ->middleware('permission:staff.disable')
        ->name('users.status');

    // Roles & Permissions Management (Spatie RBAC)
    Route::get('roles', [RoleController::class, 'index'])
        ->middleware('permission:roles.view')
        ->name('roles.index');
    Route::get('roles/create', [RoleController::class, 'create'])
        ->middleware('permission:roles.create')
        ->name('roles.create');
    Route::post('roles', [RoleController::class, 'store'])
        ->middleware('permission:roles.create')
        ->name('roles.store');
    Route::get('roles/{role}/edit', [RoleController::class, 'edit'])
        ->middleware('permission:roles.update')
        ->name('roles.edit');
    Route::match(['put', 'patch'], 'roles/{role}', [RoleController::class, 'update'])
        ->middleware('permission:roles.update')
        ->name('roles.update');
    Route::delete('roles/{role}', [RoleController::class, 'destroy'])
        ->middleware('permission:roles.delete')
        ->name('roles.destroy');
});

if (app()->environment('local')) {
    Route::get('dev/login-as-finance', function () {
        $user = User::role('finance')->first();
        auth()->login($user);
        request()->session()->regenerate();

        return redirect()->route('finance.reconciliations.index');
    })->name('dev.login.finance');

    Route::get('dev/login-as-admin', function () {
        $user = User::where('role', 'super_admin')->orWhere('role', 'admin')->first();
        auth()->login($user);
        request()->session()->regenerate();

        return redirect()->route('audit-logs.index');
    })->name('dev.login.admin');
}

require __DIR__.'/settings.php';
