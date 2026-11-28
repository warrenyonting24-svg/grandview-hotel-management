<?php

namespace App\Http\Middleware;

use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\SystemSetting;
use App\ReservationStatus;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
                'permissions' => fn () => $request->user()
                    ? $request->user()->getAllPermissions()->pluck('name')->all()
                    : [],
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'flash' => [
                'toast' => $request->session()->get('toast'),
                'success' => $request->session()->get('success'),
                'info' => $request->session()->get('info'),
                'potential_duplicates' => $request->session()->get('potential_duplicates'),
                'warning' => $request->session()->get('warning'),
                'error' => $request->session()->get('error'),
            ],
            'bookingCounts' => fn () => $request->user()?->canAccessAdministrativeModules()
                ? [
                    'pending_reservations' => Reservation::where('status', ReservationStatus::Pending)->count(),
                    'pending_verifications' => PaymentVerification::where('status', 'pending')->count(),
                ]
                : null,
            'hotelSettings' => fn () => SystemSetting::allMap(),
        ];
    }
}
