<?php

use App\Http\Controllers\Auth\EmailOtpChallengeController;
use App\Http\Controllers\CheckInOutController;
use App\Http\Controllers\CustomerBookingController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GuestController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\ReservationController;
use App\Http\Controllers\RoomController;
use App\Http\Controllers\StaffController;
use App\Models\Room;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    $rooms = Room::query()
        ->active()
        ->orderBy('price_per_night')
        ->get(['id', 'room_number', 'room_type', 'floor', 'capacity', 'price_per_night', 'status', 'description']);

    return Inertia::render('welcome', [
        'rooms' => $rooms,
    ]);
})->name('home');

Route::get('two-factor-challenge', [EmailOtpChallengeController::class, 'create'])->name('two-factor.login');
Route::post('two-factor-challenge', [EmailOtpChallengeController::class, 'store'])
    ->middleware('throttle:otp')
    ->name('two-factor.login.store');
Route::post('two-factor-challenge/resend', [EmailOtpChallengeController::class, 'resend'])
    ->middleware('throttle:otp')
    ->name('two-factor.login.resend');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::middleware('role:super_admin,admin,front_desk,customer')->group(function () {
        Route::get('rooms', [RoomController::class, 'index'])->name('rooms.index');
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
    });

    Route::middleware('role:customer')->group(function () {
        Route::get('booking', [CustomerBookingController::class, 'create'])->name('customer.booking.create');
        Route::post('booking', [CustomerBookingController::class, 'store'])->name('customer.booking.store');
        Route::get('my-reservations', [CustomerBookingController::class, 'reservations'])->name('customer.reservations.index');
        Route::get('my-reservations/{reservation}', [CustomerBookingController::class, 'show'])->name('customer.reservations.show');
    });

    Route::middleware('role:super_admin,admin,front_desk')->group(function () {
        Route::get('guests/create', [GuestController::class, 'create'])->name('guests.create');
        Route::post('guests', [GuestController::class, 'store'])->name('guests.store');
        Route::get('guests/{guest}/edit', [GuestController::class, 'edit'])->name('guests.edit');
        Route::match(['put', 'patch'], 'guests/{guest}', [GuestController::class, 'update'])->name('guests.update');
        Route::get('reservations/create', [ReservationController::class, 'create'])->name('reservations.create');
        Route::post('reservations', [ReservationController::class, 'store'])->name('reservations.store');
        Route::get('reservations/{reservation}/edit', [ReservationController::class, 'edit'])->name('reservations.edit');
        Route::match(['put', 'patch'], 'reservations/{reservation}', [ReservationController::class, 'update'])->name('reservations.update');
        Route::patch('reservations/{reservation}/cancel', [ReservationController::class, 'cancel'])->name('reservations.cancel');
        Route::patch('check-in-out/{reservation}/check-in', [CheckInOutController::class, 'checkIn'])->name('checkinout.checkin');
        Route::patch('check-in-out/{reservation}/check-out', [CheckInOutController::class, 'checkOut'])->name('checkinout.checkout');
        Route::get('guests', [GuestController::class, 'index'])->name('guests.index');
        Route::get('reservations', [ReservationController::class, 'index'])->name('reservations.index');
        Route::get('reservations/{reservation}', [ReservationController::class, 'show'])->name('reservations.show');
        Route::get('check-in-out', [CheckInOutController::class, 'index'])->name('checkinout.index');
        Route::get('payments', [PaymentController::class, 'index'])->name('payments.index');
        Route::get('payments/create', [PaymentController::class, 'create'])->name('payments.create');
        Route::post('payments', [PaymentController::class, 'store'])->name('payments.store');
        Route::get('payments/{payment}', [PaymentController::class, 'show'])->name('payments.show');
        Route::patch('guests/{guest}/status', [GuestController::class, 'updateStatus'])
            ->middleware('role:super_admin')
            ->name('guests.status');
    });

    Route::middleware('role:super_admin,admin')->group(function () {
        Route::get('rooms/create', [RoomController::class, 'create'])->name('rooms.create');
        Route::post('rooms', [RoomController::class, 'store'])->name('rooms.store');
        Route::get('rooms/{room}/edit', [RoomController::class, 'edit'])->name('rooms.edit');
        Route::patch('rooms/{room}', [RoomController::class, 'update'])->name('rooms.update');
        Route::get('reports', [ReportsController::class, 'index'])->name('reports.index');
    });

    Route::middleware('role:super_admin')->group(function () {
        Route::get('staff', [StaffController::class, 'index'])->name('staff.index');
        Route::get('staff/create', [StaffController::class, 'create'])->name('staff.create');
        Route::post('staff', [StaffController::class, 'store'])->name('staff.store');
        Route::get('staff/{user}/edit', [StaffController::class, 'edit'])->name('staff.edit');
        Route::match(['put', 'patch'], 'staff/{user}', [StaffController::class, 'update'])->name('staff.update');
        Route::patch('staff/{user}/status', [StaffController::class, 'toggleStatus'])->name('staff.status');
    });
});

require __DIR__.'/settings.php';
