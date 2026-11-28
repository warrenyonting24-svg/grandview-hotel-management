<?php

use App\Http\Controllers\Admin\AvailabilityController as AdminAvailabilityController;
use App\Http\Controllers\Admin\RoomTypeController as AdminRoomTypeController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\Auth\EmailVerificationOtpController;
use App\Http\Controllers\Auth\PasswordResetOtpController;
use App\Http\Controllers\CustomerBookingController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GuestController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PaymentVerificationController;
use App\Http\Controllers\PublicSiteController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\ReservationController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\RoomController;
use App\Http\Controllers\SecurityVerificationController;
use App\Http\Controllers\StaffController;
use Illuminate\Support\Facades\Route;

// Public Hotel Website
Route::get('/', [PublicSiteController::class, 'home'])->name('home');
Route::get('about', [PublicSiteController::class, 'about'])->name('public.about');
Route::get('rooms', [PublicSiteController::class, 'rooms'])->name('public.rooms');
Route::get('rooms/{roomType}', [PublicSiteController::class, 'roomType'])->name('public.room-type');
Route::get('availability', [PublicSiteController::class, 'availability'])->name('public.availability');
Route::get('contact', [PublicSiteController::class, 'contact'])->name('public.contact');
Route::post('contact', [PublicSiteController::class, 'sendContact'])->middleware('throttle:6,1')->name('public.contact.send');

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
    // Shared Dashboard & Admin Rooms list
    Route::middleware('role:administrator,reservation_staff,customer')->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
    });

    Route::get('admin/rooms', [RoomController::class, 'index'])
        ->middleware('permission:rooms.view')
        ->name('rooms.index');

    // Customer Booking Portal
    Route::middleware('role:customer')->group(function () {
        Route::get('book', [CustomerBookingController::class, 'create'])->name('customer.booking.create');
        Route::post('book', [CustomerBookingController::class, 'store'])->name('customer.booking.store');
        Route::get('account', [CustomerBookingController::class, 'dashboard'])->name('customer.dashboard');
        Route::get('account/reservations', [CustomerBookingController::class, 'reservations'])->name('customer.reservations.index');
        Route::get('account/reservations/{reservation}', [CustomerBookingController::class, 'show'])->name('customer.reservations.show');
        Route::post('account/reservations/{reservation}/payments', [CustomerBookingController::class, 'storePayment'])->name('customer.reservations.payments.store');
        Route::post('account/reservations/{reservation}/cancel', [CustomerBookingController::class, 'cancel'])->name('customer.reservations.cancel');
        Route::get('account/reservations/payments/{payment}/receipt', [CustomerBookingController::class, 'receipt'])->name('customer.payments.receipt');
    });

    // Legacy customer route redirects
    Route::redirect('booking', '/book');
    Route::redirect('my-reservations', '/account/reservations');
    Route::redirect('my-reservations/{reservation}', '/account/reservations/{reservation}');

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

    // Guests / Customer Management
    Route::get('guests', [GuestController::class, 'index'])
        ->middleware('permission:customers.view')
        ->name('guests.index');
    Route::get('guests/create', [GuestController::class, 'create'])
        ->middleware('permission:customers.create')
        ->name('guests.create');
    Route::post('guests', [GuestController::class, 'store'])
        ->middleware('permission:customers.create')
        ->name('guests.store');
    Route::get('guests/check-duplicate', [GuestController::class, 'checkDuplicate'])
        ->middleware('permission:customers.create')
        ->name('guests.check-duplicate');
    Route::get('guests/{guest}', [GuestController::class, 'show'])
        ->middleware('permission:customers.view')
        ->name('guests.show');
    Route::get('guests/{guest}/edit', [GuestController::class, 'edit'])
        ->middleware('permission:customers.update')
        ->name('guests.edit');
    Route::match(['put', 'patch'], 'guests/{guest}', [GuestController::class, 'update'])
        ->middleware('permission:customers.update')
        ->name('guests.update');
    Route::patch('guests/{guest}/status', [GuestController::class, 'updateStatus'])
        ->middleware('permission:customers.disable')
        ->name('guests.status');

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
        ->middleware('permission:payment.view')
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

    // Rooms Management
    Route::get('admin/rooms/create', [RoomController::class, 'create'])
        ->middleware('permission:rooms.create')
        ->name('rooms.create');
    Route::post('admin/rooms', [RoomController::class, 'store'])
        ->middleware('permission:rooms.create')
        ->name('rooms.store');
    Route::get('admin/rooms/{room}/edit', [RoomController::class, 'edit'])
        ->middleware('permission:rooms.update')
        ->name('rooms.edit');
    Route::patch('admin/rooms/{room}', [RoomController::class, 'update'])
        ->middleware('permission:rooms.update')
        ->name('rooms.update');

    // Room Types & Amenities Management
    Route::get('admin/room-types', [AdminRoomTypeController::class, 'index'])
        ->middleware('permission:room_types.view')
        ->name('admin.room-types.index');
    Route::get('admin/room-types/create', [AdminRoomTypeController::class, 'create'])
        ->middleware('permission:room_types.manage')
        ->name('admin.room-types.create');
    Route::post('admin/room-types', [AdminRoomTypeController::class, 'store'])
        ->middleware('permission:room_types.manage')
        ->name('admin.room-types.store');
    Route::get('admin/room-types/{roomType}/edit', [AdminRoomTypeController::class, 'edit'])
        ->middleware('permission:room_types.manage')
        ->name('admin.room-types.edit');
    Route::patch('admin/room-types/{roomType}', [AdminRoomTypeController::class, 'update'])
        ->middleware('permission:room_types.manage')
        ->name('admin.room-types.update');
    Route::delete('admin/room-types/{roomType}/images/{image}', [AdminRoomTypeController::class, 'destroyImage'])
        ->middleware('permission:room_types.manage')
        ->name('admin.room-types.images.destroy');

    // Admin Availability Calendar
    Route::get('admin/availability', [AdminAvailabilityController::class, 'index'])
        ->middleware('permission:rooms.view')
        ->name('admin.availability.index');

    // System Settings
    Route::get('admin/settings', [AdminSettingsController::class, 'index'])
        ->middleware('permission:settings.view')
        ->name('admin.settings.index');
    Route::put('admin/settings', [AdminSettingsController::class, 'update'])
        ->middleware('permission:settings.update')
        ->name('admin.settings.update');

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
        ->middleware('permission:activity.view')
        ->name('audit-logs.index');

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

    // Roles & Permissions Management (Spatie RBAC)
    Route::get('roles', [RoleController::class, 'index'])
        ->middleware('permission:permissions.manage')
        ->name('roles.index');
    Route::get('roles/{role}/edit', [RoleController::class, 'edit'])
        ->middleware('permission:permissions.manage')
        ->name('roles.edit');
    Route::match(['put', 'patch'], 'roles/{role}', [RoleController::class, 'update'])
        ->middleware('permission:permissions.manage')
        ->name('roles.update');

    // Security Verification Code
    Route::post('security/verification-code', [SecurityVerificationController::class, 'sendCode'])
        ->name('security.verification-code');
});

require __DIR__.'/settings.php';
