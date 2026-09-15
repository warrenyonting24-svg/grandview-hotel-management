<?php

use App\UserRole;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('users')
            ->whereIn('role', ['owner', 'manager', 'receptionist', 'accountant', 'housekeeping', 'maintenance'])
            ->update([
                'role' => DB::raw("CASE
                    WHEN role = 'owner' THEN 'super_admin'
                    WHEN role = 'manager' THEN 'admin'
                    WHEN role = 'receptionist' THEN 'admin'
                    WHEN role = 'accountant' THEN 'admin'
                    WHEN role = 'housekeeping' THEN 'admin'
                    WHEN role = 'maintenance' THEN 'admin'
                    ELSE role
                END"),
            ]);

        DB::table('users')
            ->whereNull('role')
            ->update(['role' => UserRole::Customer->value]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('users')
            ->whereIn('role', ['super_admin', 'admin', 'customer'])
            ->update([
                'role' => DB::raw("CASE
                    WHEN role = 'super_admin' THEN 'owner'
                    WHEN role = 'admin' THEN 'manager'
                    ELSE 'receptionist'
                END"),
            ]);
    }
};
