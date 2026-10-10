<?php

namespace Database\Factories;

use App\Models\Guest;
use App\Models\GuestMerge;
use App\Models\User;
use App\UserRole;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GuestMerge>
 */
class GuestMergeFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'source_guest_id' => Guest::factory(),
            'surviving_guest_id' => Guest::factory(),
            'user_id' => User::factory()->create(['role' => UserRole::Admin]),
            'reason' => 'Duplicate profile consolidation',
            'notes' => fake()->sentence(),
            'reservations_moved_count' => 1,
        ];
    }
}
