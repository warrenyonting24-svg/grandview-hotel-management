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

        abort_unless($user !== null && $user->is_active, 403);

        // Super Admin has full administrative access across all staff routes
        if ($user->isSuperAdmin() && ! in_array('customer', $roles, true)) {
            return $next($request);
        }

        $allowedRoles = array_values(array_filter(
            array_map(fn (string $role) => UserRole::tryFrom($role), $roles),
            fn (?UserRole $role) => $role !== null,
        ));

        $hasEnumMatch = in_array($user->role, $allowedRoles, true);
        $hasSpatieMatch = $user->hasAnyRole($roles);

        abort_unless($hasEnumMatch || $hasSpatieMatch, 403);

        return $next($request);
    }
}
