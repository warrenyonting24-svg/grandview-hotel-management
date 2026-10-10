<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('night_audit_runs', function (Blueprint $table): void {
            $table->id();
            $table->date('audit_date')->unique()->comment('The business date this audit covers. One audit per date.');
            $table->string('status')->default('pending')->comment('pending | completed | failed');
            $table->foreignId('run_by_user_id')->nullable()->constrained('users')->nullOnDelete();

            // Operational snapshot at time of audit
            $table->unsignedInteger('arrivals_total')->default(0);
            $table->unsignedInteger('arrivals_checked_in')->default(0);
            $table->unsignedInteger('arrivals_no_show')->default(0);
            $table->unsignedInteger('departures_total')->default(0);
            $table->unsignedInteger('departures_checked_out')->default(0);
            $table->unsignedInteger('departures_pending')->default(0);
            $table->unsignedInteger('in_house_total')->default(0);
            $table->unsignedInteger('overstays_count')->default(0);
            $table->unsignedInteger('rooms_occupied')->default(0);
            $table->unsignedInteger('rooms_available')->default(0);
            $table->unsignedInteger('rooms_cleaning')->default(0);
            $table->unsignedInteger('rooms_maintenance')->default(0);

            // Financial snapshot (from folio charges & payments recorded up to audit time)
            $table->decimal('accommodation_revenue', 12, 2)->default(0)->comment('Total active room charge amounts for checked-in/checked-out stays covering audit date');
            $table->decimal('incidental_revenue', 12, 2)->default(0)->comment('Non-room active folio charges for same reservations');
            $table->decimal('total_revenue', 12, 2)->default(0);
            $table->decimal('payments_collected', 12, 2)->default(0)->comment('Paid payments received on audit date');
            $table->decimal('outstanding_balances', 12, 2)->default(0)->comment('Remaining balances across all checked-in reservations');

            $table->text('notes')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('night_audit_runs');
    }
};
