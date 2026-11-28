<?php

namespace App\Http\Controllers;

use App\Services\SensitiveActionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class SecurityVerificationController extends Controller
{
    public function __construct(
        protected SensitiveActionService $sensitiveActionService
    ) {}

    /**
     * Dispatch a security verification code to the authenticated user's email.
     */
    public function sendCode(Request $request): JsonResponse|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 401);

        $action = (string) $request->input('action', 'Sensitive Administrative Action');

        $this->sensitiveActionService->sendVerificationCode($user, $action);

        $message = __('A 6-digit security code has been sent to your registered email address.');

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => $message,
            ]);
        }

        Inertia::flash('toast', [
            'type' => 'info',
            'message' => $message,
        ]);

        return back()->with('status', $message);
    }
}
