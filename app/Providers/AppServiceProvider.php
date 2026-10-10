<?php

namespace App\Providers;

use App\Http\Middleware\EnsurePasswordIsConfirmed;
use App\Models\CashReconciliation;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\User;
use App\Policies\CashReconciliationPolicy;
use App\Policies\GuestPolicy;
use App\Policies\PaymentPolicy;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Spatie\Permission\Models\Permission;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(
            RequirePassword::class,
            EnsurePasswordIsConfirmed::class,
        );
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Gate::policy(Guest::class, GuestPolicy::class);
        Gate::policy(Payment::class, PaymentPolicy::class);
        Gate::policy(CashReconciliation::class, CashReconciliationPolicy::class);

        Gate::before(function ($user, string $ability): ?bool {
            if ($user instanceof User) {
                if ($user->isSuperAdmin() || $user->hasRole('super_admin')) {
                    return true;
                }

                // If no Spatie roles or permissions are assigned in DB (e.g. unseeded test environments),
                // evaluate directly against the authoritative departmental role permission matrix.
                if ($user->permissions->isEmpty() && $user->roles->isEmpty()) {
                    return $user->hasPermissionViaRoleMatrix($ability) ? true : null;
                }

                // If the permission isn't defined in the Spatie database, check the matrix.
                if (! Permission::query()->where('name', $ability)->exists()) {
                    return $user->hasPermissionViaRoleMatrix($ability) ? true : null;
                }
            }

            return null;
        });
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
