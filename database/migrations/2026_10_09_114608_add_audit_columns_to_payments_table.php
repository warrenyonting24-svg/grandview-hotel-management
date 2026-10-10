<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Adds additive, nullable columns so payments can record who captured them,
     * an optional proof-of-payment attachment, and reversal (refund / void) metadata
     * without ever deleting or rewriting the original financial record.
     */
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('recorded_by_user_id')->nullable()->after('notes')->constrained('users')->nullOnDelete();
            $table->string('proof_path')->nullable()->after('recorded_by_user_id');
            $table->timestamp('reversed_at')->nullable()->after('proof_path');
            $table->foreignId('reversed_by_user_id')->nullable()->after('reversed_at')->constrained('users')->nullOnDelete();
            $table->text('reversal_reason')->nullable()->after('reversed_by_user_id');

            $table->index('reference_number');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex(['reference_number']);
            $table->dropConstrainedForeignId('reversed_by_user_id');
            $table->dropConstrainedForeignId('recorded_by_user_id');
            $table->dropColumn(['proof_path', 'reversed_at', 'reversal_reason']);
        });
    }
};
