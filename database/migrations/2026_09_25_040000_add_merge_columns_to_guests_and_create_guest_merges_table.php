<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->foreignId('merged_into_guest_id')
                ->nullable()
                ->after('is_active')
                ->constrained('guests')
                ->nullOnDelete();
            $table->timestamp('merged_at')->nullable()->after('merged_into_guest_id');
        });

        Schema::create('guest_merges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('source_guest_id')->constrained('guests')->cascadeOnDelete();
            $table->foreignId('surviving_guest_id')->constrained('guests')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('reason');
            $table->text('notes')->nullable();
            $table->unsignedInteger('reservations_moved_count')->default(0);
            $table->timestamps();

            $table->index('source_guest_id');
            $table->index('surviving_guest_id');
            $table->index('user_id');
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('guest_merges');

        Schema::table('guests', function (Blueprint $table) {
            $table->dropForeign(['merged_into_guest_id']);
            $table->dropColumn(['merged_into_guest_id', 'merged_at']);
        });
    }
};
