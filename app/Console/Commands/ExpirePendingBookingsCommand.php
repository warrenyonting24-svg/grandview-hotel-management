<?php

namespace App\Console\Commands;

use App\Services\ReservationBookingService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('bookings:expire-holds')]
#[Description('Cancel unpaid pending reservations whose hold window has expired')]
class ExpirePendingBookingsCommand extends Command
{
    public function handle(ReservationBookingService $bookingService): int
    {
        $count = $bookingService->expirePendingHolds();
        $this->info("Expired {$count} pending booking hold(s).");

        return self::SUCCESS;
    }
}
