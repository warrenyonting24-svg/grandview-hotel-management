<?php

namespace Database\Factories;

use App\Models\Room;
use App\RoomStatus;
use App\RoomType;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Room>
 */
class RoomFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'room_number' => (string) fake()->unique()->numberBetween(101, 999),
            'room_type' => fake()->randomElement(RoomType::cases()),
            'floor' => fake()->numberBetween(1, 9),
            'capacity' => fake()->numberBetween(1, 4),
            'price_per_night' => fake()->randomFloat(2, 50, 500),
            'status' => RoomStatus::Available,
            'description' => fake()->optional()->sentence(),
            'is_active' => true,
        ];
    }
}
