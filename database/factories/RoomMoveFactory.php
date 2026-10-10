<?php

namespace Database\Factories;

use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomMove;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/**
 * @extends Factory<RoomMove>
 */
class RoomMoveFactory extends Factory
{
    protected $model = RoomMove::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'reservation_id' => Reservation::factory(),
            'from_room_id' => Room::factory(),
            'to_room_id' => Room::factory(),
            'user_id' => User::factory(),
            'reason' => $this->faker->randomElement([
                'Guest requested higher floor',
                'Plumbing maintenance issue in room',
                'Room upgrade request',
                'Air conditioning defect',
                'Guest preference for quieter room',
            ]),
            'notes' => $this->faker->optional()->sentence(),
            'moved_at' => Carbon::now(),
        ];
    }
}
