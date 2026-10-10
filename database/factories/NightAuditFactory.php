<?php

namespace Database\Factories;

use App\Models\NightAudit;
use App\NightAuditStatus;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/**
 * @extends Factory<NightAudit>
 */
class NightAuditFactory extends Factory
{
    protected $model = NightAudit::class;

    public function definition(): array
    {
        $arrivalsTotal = $this->faker->numberBetween(0, 10);
        $arrivalsCheckedIn = $this->faker->numberBetween(0, $arrivalsTotal);
        $arrivalsNoShow = $arrivalsTotal - $arrivalsCheckedIn > 0
            ? $this->faker->numberBetween(0, $arrivalsTotal - $arrivalsCheckedIn)
            : 0;

        $departuresTotal = $this->faker->numberBetween(0, 10);
        $departuresCheckedOut = $this->faker->numberBetween(0, $departuresTotal);
        $departuresPending = $departuresTotal - $departuresCheckedOut;

        $accommodationRevenue = $this->faker->randomFloat(2, 0, 50000);
        $incidentalRevenue = $this->faker->randomFloat(2, 0, 10000);

        return [
            'audit_date' => Carbon::today()->subDays($this->faker->numberBetween(1, 365))->toDateString(),
            'status' => NightAuditStatus::Completed,
            'run_by_user_id' => null,
            'arrivals_total' => $arrivalsTotal,
            'arrivals_checked_in' => $arrivalsCheckedIn,
            'arrivals_no_show' => $arrivalsNoShow,
            'departures_total' => $departuresTotal,
            'departures_checked_out' => $departuresCheckedOut,
            'departures_pending' => $departuresPending,
            'in_house_total' => $this->faker->numberBetween(0, 30),
            'overstays_count' => $this->faker->numberBetween(0, 3),
            'rooms_occupied' => $this->faker->numberBetween(0, 20),
            'rooms_available' => $this->faker->numberBetween(0, 10),
            'rooms_cleaning' => $this->faker->numberBetween(0, 5),
            'rooms_maintenance' => $this->faker->numberBetween(0, 2),
            'accommodation_revenue' => $accommodationRevenue,
            'incidental_revenue' => $incidentalRevenue,
            'total_revenue' => $accommodationRevenue + $incidentalRevenue,
            'payments_collected' => $this->faker->randomFloat(2, 0, $accommodationRevenue + $incidentalRevenue),
            'outstanding_balances' => $this->faker->randomFloat(2, 0, 20000),
            'notes' => null,
            'completed_at' => Carbon::now(),
        ];
    }

    public function completed(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => NightAuditStatus::Completed,
            'completed_at' => Carbon::now(),
        ]);
    }

    public function failed(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => NightAuditStatus::Failed,
            'completed_at' => null,
        ]);
    }

    public function forDate(string $date): static
    {
        return $this->state(fn (array $attributes) => [
            'audit_date' => $date,
        ]);
    }
}
