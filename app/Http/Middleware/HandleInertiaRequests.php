<?php

namespace App\Http\Middleware;

use App\Models\Reservation;
use App\Models\Room;
use App\ReservationStatus;
use App\RoomStatus;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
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
            'frontDeskCounts' => fn () => $request->user()?->canAccessAdministrativeModules()
                ? [
                    'arrivals' => Reservation::where('status', ReservationStatus::Confirmed)
                        ->whereDate('check_in_date', now()->toDateString())
                        ->count(),
                    'departures' => Reservation::where('status', ReservationStatus::CheckedIn)
                        ->whereDate('check_out_date', now()->toDateString())
                        ->count(),
                    'cleaning' => Room::active()->where('status', RoomStatus::Cleaning)->count(),
                ]
                : null,
        ];
    }
}
