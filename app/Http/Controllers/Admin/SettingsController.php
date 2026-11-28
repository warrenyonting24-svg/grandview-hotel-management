<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\SystemSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    /**
     * Allowed keys and their setting group.
     *
     * @var array<string, string>
     */
    private const KEYS = [
        'hotel_name' => 'hotel',
        'about_short' => 'hotel',
        'about_description' => 'hotel',
        'hotel_address' => 'contact',
        'contact_phone' => 'contact',
        'contact_email' => 'contact',
        'check_in_time' => 'booking',
        'check_out_time' => 'booking',
        'cancellation_policy' => 'booking',
        'cancellation_window_days' => 'booking',
        'pending_hold_hours' => 'booking',
        'max_stay_nights' => 'booking',
        'max_advance_booking_days' => 'booking',
        'payment_instructions' => 'payment',
    ];

    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('settings.view'), 403);

        $current = SystemSetting::allMap();
        $values = [];
        foreach (array_keys(self::KEYS) as $key) {
            $values[$key] = $current[$key] ?? '';
        }

        // Sensible numeric defaults for booking rule fields when unset
        $values['hotel_name'] = $values['hotel_name'] ?: 'Grandview Hotel & Suites';
        $values['cancellation_window_days'] = $values['cancellation_window_days'] ?: '2';
        $values['pending_hold_hours'] = $values['pending_hold_hours'] ?: '24';
        $values['max_stay_nights'] = $values['max_stay_nights'] ?: '30';
        $values['max_advance_booking_days'] = $values['max_advance_booking_days'] ?: '365';

        return Inertia::render('admin/settings/index', [
            'settings' => $values,
            'canUpdate' => $request->user()->can('settings.update'),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        abort_unless($request->user()->can('settings.update'), 403);

        $validated = $request->validate([
            'hotel_name' => ['required', 'string', 'max:150'],
            'about_short' => ['nullable', 'string', 'max:300'],
            'about_description' => ['nullable', 'string', 'max:5000'],
            'hotel_address' => ['nullable', 'string', 'max:300'],
            'contact_phone' => ['nullable', 'string', 'max:50'],
            'contact_email' => ['nullable', 'email', 'max:150'],
            'check_in_time' => ['nullable', 'string', 'max:50'],
            'check_out_time' => ['nullable', 'string', 'max:50'],
            'cancellation_policy' => ['nullable', 'string', 'max:1000'],
            'cancellation_window_days' => ['required', 'integer', 'min:0', 'max:90'],
            'pending_hold_hours' => ['required', 'integer', 'min:1', 'max:168'],
            'max_stay_nights' => ['required', 'integer', 'min:1', 'max:365'],
            'max_advance_booking_days' => ['required', 'integer', 'min:1', 'max:1095'],
            'payment_instructions' => ['nullable', 'string', 'max:2000'],
        ]);

        foreach (self::KEYS as $key => $group) {
            $val = array_key_exists($key, $validated) ? (string) ($validated[$key] ?? '') : '';
            SystemSetting::setValue($key, $val !== '' ? $val : null, $group, $request->user()->id);
        }

        AuditLog::record([
            'user_id' => $request->user()->id,
            'action' => 'settings.updated',
            'description' => "System settings updated by {$request->user()->name}",
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('System settings saved.')]);

        return back();
    }
}
