<?php

namespace App\Http\Middleware;

use App\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        $allowedRoles = array_values(array_filter(
            array_map(fn (string $role) => UserRole::tryFrom($role), $roles),
            fn (?UserRole $role) => $role !== null,
        ));

        abort_unless(
            $user !== null && $user->is_active && in_array($user->role, $allowedRoles, true),
            403,
        );

        return $next($request);
    }
}
