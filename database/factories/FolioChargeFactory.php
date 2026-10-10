<?php

namespace Database\Factories;

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Models\FolioCharge;
use App\Models\Reservation;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/**
 * @extends Factory<FolioCharge>
 */
class FolioChargeFactory extends Factory
{
    protected $model = FolioCharge::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $quantity = $this->faker->numberBetween(1, 3);
        $unitPrice = $this->faker->randomFloat(2, 100, 1500);
        $totalAmount = round($quantity * $unitPrice, 2);

        return [
            'reservation_id' => Reservation::factory(),
            'charge_category' => $this->faker->randomElement(FolioChargeCategory::cases()),
            'description' => $this->faker->sentence(3),
            'quantity' => $quantity,
            'unit_price' => $unitPrice,
            'total_amount' => $totalAmount,
            'charge_date' => Carbon::now(),
            'created_by_user_id' => User::factory(),
            'notes' => $this->faker->optional()->sentence(),
            'status' => FolioChargeStatus::Active,
        ];
    }
}
