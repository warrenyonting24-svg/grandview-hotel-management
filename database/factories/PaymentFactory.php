<?php

namespace Database\Factories;

use App\Models\Payment;
use App\Models\Reservation;
use App\PaymentMethod;
use App\PaymentStatus;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Payment>
 */
class PaymentFactory extends Factory
{
    protected static int $sequence = 1;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'reservation_id' => Reservation::factory(),
            'payment_number' => sprintf('PAY-%06d', static::$sequence++),
            'amount' => fake()->randomFloat(2, 500, 5000),
            'payment_method' => fake()->randomElement(PaymentMethod::cases()),
            'payment_date' => now()->toDateString(),
            'status' => PaymentStatus::Paid,
            'reference_number' => fake()->optional()->bothify('REF-#####'),
            'notes' => fake()->optional()->sentence(),
        ];
    }
}
