<?php

namespace Database\Factories;

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\ReservationStatus;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Reservation>
 */
class ReservationFactory extends Factory
{
    protected static int $sequence = 1;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $checkIn = Carbon::instance(fake()->dateTimeBetween('+1 days', '+14 days'));
        $nights = fake()->numberBetween(1, 7);
        $checkOut = (clone $checkIn)->addDays($nights);
        $price = fake()->randomElement([1500, 2000, 2500, 3500, 5000]);

        return [
            'guest_id' => Guest::factory(),
            'room_id' => Room::factory(),
            'reservation_number' => sprintf('RES-%05d', static::$sequence++),
            'check_in_date' => $checkIn->toDateString(),
            'check_out_date' => $checkOut->toDateString(),
            'adults' => fake()->numberBetween(1, 3),
            'children' => fake()->numberBetween(0, 2),
            'status' => ReservationStatus::Confirmed,
            'price_per_night' => $price,
            'number_of_nights' => $nights,
            'total_amount' => $price * $nights,
            'special_requests' => fake()->optional()->sentence(),
            'notes' => fake()->optional()->sentence(),
        ];
    }

    public function noShow(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => ReservationStatus::NoShow,
            'no_show_at' => Carbon::now(),
        ]);
    }
}
