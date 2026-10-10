<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RoleMiddleware;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Session\Middleware\AuthenticateSession;
use Inertia\Inertia;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->alias([
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
        ]);

        $middleware->web(append: [
            AuthenticateSession::class,
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->respond(function (Response $response, Throwable $exception, Request $request) {
            $statusCode = $response->getStatusCode();

            if (in_array($statusCode, [403, 404, 419, 429, 500, 503], true)
                && ! ($request->is('api/*') || $request->expectsJson())) {

                $errorDetails = match ($statusCode) {
                    403 => [
                        'title' => 'Restricted Departmental Area',
                        'description' => 'Your account does not possess the permissions or clearance required to view this hotel department or operational record.',
                    ],
                    404 => [
                        'title' => 'Page or Folio Not Located',
                        'description' => 'The room listing, guest reservation folio, or hotel page you requested could not be located in our management database.',
                    ],
                    419 => [
                        'title' => 'Security Session Expired',
                        'description' => 'Your active Grandview session has timed out due to inactivity to safeguard guest folios and financial transactions.',
                    ],
                    429 => [
                        'title' => 'Request Limit Exceeded',
                        'description' => 'Multiple rapid interactions were received from your workstation. Please pause briefly before retrying.',
                    ],
                    500 => [
                        'title' => 'Internal System Exception',
                        'description' => 'An unexpected condition occurred within the Grandview management system. No guest data or transactions have been compromised.',
                    ],
                    503 => [
                        'title' => 'Scheduled System Maintenance',
                        'description' => 'Grandview Hotel & Suites management services are momentarily undergoing scheduled maintenance or daily ledger synchronization.',
                    ],
                    default => [
                        'title' => "Error {$statusCode}",
                        'description' => 'An unexpected error occurred while processing your hotel management request.',
                    ],
                };

                return Inertia::render('error', [
                    'status' => $statusCode,
                    'title' => $errorDetails['title'],
                    'description' => $errorDetails['description'],
                ])->toResponse($request)->setStatusCode($statusCode);
            }

            return $response;
        });
    })->create();
