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
        Schema::table('cash_reconciliations', function (Blueprint $table) {
            $table->string('reference_number', 50)->nullable()->unique()->after('id');
            $table->decimal('expected_card_amount', 12, 2)->default(0)->after('actual_cash_amount');
            $table->decimal('actual_card_amount', 12, 2)->default(0)->after('expected_card_amount');
            $table->decimal('expected_bank_amount', 12, 2)->default(0)->after('actual_card_amount');
            $table->decimal('actual_bank_amount', 12, 2)->default(0)->after('expected_bank_amount');
            $table->foreignId('approved_by_user_id')->nullable()->after('verified_by_user_id')->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable()->after('closed_at');
            $table->timestamp('approved_at')->nullable()->after('reviewed_at');
        });

        Schema::create('cash_reconciliation_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cash_reconciliation_id')->constrained('cash_reconciliations')->cascadeOnDelete();
            $table->foreignId('payment_id')->constrained('payments')->cascadeOnDelete();
            $table->string('payment_method', 30);
            $table->decimal('amount', 12, 2);
            $table->timestamps();

            $table->unique(['cash_reconciliation_id', 'payment_id'], 'crp_rec_payment_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('cash_reconciliation_payments');

        Schema::table('cash_reconciliations', function (Blueprint $table) {
            $table->dropForeign(['approved_by_user_id']);
            $table->dropColumn([
                'reference_number',
                'expected_card_amount',
                'actual_card_amount',
                'expected_bank_amount',
                'actual_bank_amount',
                'approved_by_user_id',
                'submitted_at',
                'approved_at',
            ]);
        });
    }
};
