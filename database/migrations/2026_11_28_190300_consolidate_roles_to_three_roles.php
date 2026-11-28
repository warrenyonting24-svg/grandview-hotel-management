<?php

use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Map legacy/removed roles onto the 3 consolidated roles
        DB::table('users')
            ->whereIn('role', ['super_admin', 'admin', 'manager', 'owner'])
            ->update(['role' => 'administrator']);

        DB::table('users')
            ->whereIn('role', ['front_desk', 'finance', 'receptionist', 'accountant', 'reservations'])
            ->update(['role' => 'reservation_staff']);

        DB::table('users')
            ->whereIn('role', ['housekeeping', 'maintenance'])
            ->update([
                'role' => 'reservation_staff',
                'is_active' => false,
            ]);

        // Ensure column default is customer
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('customer')->change();
        });

        // Re-seed Spatie roles & permissions and sync every user's role assignment
        app(RolesAndPermissionsSeeder::class)->run();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('receptionist')->change();
        });
    }
};
