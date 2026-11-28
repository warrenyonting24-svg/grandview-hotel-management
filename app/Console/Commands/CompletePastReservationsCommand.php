<?php

namespace App\Console\Commands;

use App\Services\ReservationBookingService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('bookings:complete-stays')]
#[Description('Mark confirmed reservations whose check-out date has passed as completed')]
class CompletePastReservationsCommand extends Command
{
    public function handle(ReservationBookingService $bookingService): int
    {
        $count = $bookingService->completePastReservations();
        $this->info("Completed {$count} past confirmed reservation(s).");

        return self::SUCCESS;
    }
}
