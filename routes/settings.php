<?php

use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'role:super_admin,admin,customer'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
});

Route::middleware(['auth', 'verified', 'role:super_admin,admin,customer'])->group(function () {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::post('settings/two-factor/enable', [SecurityController::class, 'enableTwoFactor'])
        ->middleware(RequirePassword::class)
        ->name('two-factor.enable');
    Route::post('settings/two-factor/disable', [SecurityController::class, 'disableTwoFactor'])
        ->middleware(RequirePassword::class)
        ->name('two-factor.disable');
    Route::post('settings/two-factor/verify', [SecurityController::class, 'verifyTwoFactor'])
        ->middleware(RequirePassword::class)
        ->middleware('throttle:otp')
        ->name('two-factor.verify');
    Route::post('settings/two-factor/resend', [SecurityController::class, 'resendTwoFactorCode'])
        ->middleware(RequirePassword::class)
        ->middleware('throttle:otp')
        ->name('two-factor.resend');

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');
});

Route::get('.well-known/passkey-endpoints', function () {
    return response()->json([
        'enroll' => route('security.edit'),
        'manage' => route('security.edit'),
    ]);
})->name('well-known.passkeys');
