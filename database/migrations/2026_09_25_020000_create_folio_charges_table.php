<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('folio_charges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reservation_id')->constrained('reservations')->cascadeOnDelete();
            $table->string('charge_category', 30)->default('other');
            $table->string('description', 255);
            $table->unsignedInteger('quantity')->default(1);
            $table->decimal('unit_price', 10, 2);
            $table->decimal('total_amount', 10, 2);
            $table->dateTime('charge_date');
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->string('status', 30)->default('active');
            $table->timestamps();

            $table->index('reservation_id');
            $table->index('charge_category');
            $table->index('charge_date');
            $table->index('status');
            $table->index('created_at');
        });

        // Deterministic, idempotent backfill for existing reservations
        $now = Carbon::now();
        $reservations = DB::table('reservations')
            ->whereNotExists(function ($query) {
                $query->select(DB::raw(1))
                    ->from('folio_charges')
                    ->whereColumn('folio_charges.reservation_id', 'reservations.id')
                    ->where('folio_charges.charge_category', 'room');
            })
            ->get();

        foreach ($reservations as $reservation) {
            $nights = max(1, (int) ($reservation->number_of_nights ?? 1));
            $totalAmount = bcadd((string) $reservation->total_amount, '0.00', 2);
            $pricePerNight = $reservation->price_per_night !== null && bccomp((string) $reservation->price_per_night, '0.00', 2) > 0
                ? bcadd((string) $reservation->price_per_night, '0.00', 2)
                : bcdiv($totalAmount, (string) $nights, 2);
            $nightText = $nights === 1 ? 'night' : 'nights';

            DB::table('folio_charges')->insert([
                'reservation_id' => $reservation->id,
                'charge_category' => 'room',
                'description' => "Room Accommodation ({$nights} {$nightText})",
                'quantity' => $nights,
                'unit_price' => $pricePerNight,
                'total_amount' => $totalAmount,
                'charge_date' => $reservation->check_in_date ?? $reservation->created_at ?? $now,
                'created_by_user_id' => null,
                'notes' => 'Initial accommodation charge migrated from booking total.',
                'status' => 'active',
                'created_at' => $reservation->created_at ?? $now,
                'updated_at' => $reservation->updated_at ?? $now,
            ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('folio_charges');
    }
};
