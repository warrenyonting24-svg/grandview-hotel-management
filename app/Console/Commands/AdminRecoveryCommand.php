<?php

namespace App\Console\Commands;

use App\Models\AuditLog;
use App\Models\User;
use App\UserRole;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class AdminRecoveryCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'hms:admin-recovery
                            {--email= : Email address of the administrator account to recover or create}
                            {--password= : Optional specific password to set for the administrator}
                            {--force : Bypass interactive confirmation prompt}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Break-glass recovery procedure to restore Super Admin access and system permissions';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $this->warn('=====================================================');
        $this->warn(' GRANDVIEW HMS - BREAK-GLASS EMERGENCY RECOVERY');
        $this->warn('=====================================================');
        $this->line('This command executes an emergency recovery procedure to ensure system');
        $this->line('administrators are never permanently locked out of the hotel application.');
        $this->newLine();

        $email = $this->option('email');

        if (! $email) {
            $existing = User::where('role', UserRole::Administrator)->first();
            $defaultEmail = $existing?->email ?? 'admin@grandviewhotel.test';
            $email = $this->ask('Enter the email address of the Administrator account', $defaultEmail);
        }

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error("Invalid email address format: '{$email}'");

            return Command::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm("Are you sure you want to execute emergency recovery for '{$email}'?", false)) {
            $this->info('Recovery procedure aborted by operator.');

            return Command::SUCCESS;
        }

        $password = $this->option('password');
        $generatedPassword = null;

        if (! $password) {
            $generatedPassword = Str::password(16, true, true, false, false);
            $password = $generatedPassword;
        }

        DB::beginTransaction();

        try {
            // 1. Ensure administrator Spatie role exists
            $adminRole = Role::firstOrCreate(
                ['name' => 'administrator', 'guard_name' => 'web']
            );

            // Sync all registered permissions to administrator
            $allPermissions = Permission::query()->where('guard_name', 'web')->pluck('name')->all();
            $adminRole->syncPermissions($allPermissions);

            // 2. Find or create the user
            $user = User::where('email', $email)->first();

            $isNew = false;
            $oldValues = [];

            if (! $user) {
                $isNew = true;
                $user = User::create([
                    'name' => 'System Administrator',
                    'email' => $email,
                    'password' => Hash::make($password),
                    'role' => UserRole::Administrator,
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]);
            } else {
                $oldValues = [
                    'role' => $user->role?->value,
                    'is_active' => $user->is_active,
                ];

                $user->role = UserRole::Administrator;
                $user->is_active = true;
                $user->password = Hash::make($password);
                $user->email_verified_at = $user->email_verified_at ?? now();
                $user->save();
            }

            // Ensure Spatie role is attached
            $user->syncRoles(['administrator']);

            // Forget cached permissions
            app()[PermissionRegistrar::class]->forgetCachedPermissions();

            // 3. Record full audit trail
            AuditLog::record([
                'user_id' => $user->id,
                'action' => 'admin.break_glass_recovery',
                'auditable' => $user,
                'description' => "Emergency administrative break-glass recovery executed via CLI for {$user->email} (".($isNew ? 'New account provisioned' : 'Existing account restored').')',
                'old_values' => $oldValues,
                'new_values' => [
                    'email' => $user->email,
                    'role' => UserRole::Administrator->value,
                    'is_active' => true,
                ],
                'metadata' => [
                    'executed_from' => 'cli',
                    'permissions_synced' => count($allPermissions),
                ],
            ]);

            DB::commit();

            $this->newLine();
            $this->info('✓ Break-glass recovery successfully completed!');
            $this->table(
                ['Attribute', 'Value'],
                [
                    ['Account Name', $user->name],
                    ['Email Address', $user->email],
                    ['Role', 'Administrator (Role & Spatie RBAC)'],
                    ['Status', 'Active'],
                    ['Assigned Permissions', count($allPermissions).' permissions synced'],
                    ['Temporary Password', $generatedPassword ? $generatedPassword : '[Provided via --password option]'],
                ]
            );

            if ($generatedPassword) {
                $this->warn('IMPORTANT: Please log in immediately and update this temporary password.');
            }

            return Command::SUCCESS;
        } catch (\Throwable $e) {
            DB::rollBack();
            $this->error('Emergency recovery failed: '.$e->getMessage());

            return Command::FAILURE;
        }
    }
}
