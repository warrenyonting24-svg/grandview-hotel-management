<?php

namespace App\Http\Controllers;

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\Http\Requests\StoreFolioChargeRequest;
use App\Models\FolioCharge;
use App\Models\Reservation;
use App\ReservationStatus;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class FolioChargeController extends Controller
{
    public function store(StoreFolioChargeRequest $request, Reservation $reservation): RedirectResponse
    {
        abort_unless($request->user()?->can('folio.charge'), 403);

        $validated = $request->validated();

        $quantity = (int) $validated['quantity'];
        $unitPrice = bcadd((string) $validated['unit_price'], '0.00', 2);
        $totalAmount = bcmul((string) $quantity, $unitPrice, 2);

        $charge = DB::transaction(function () use ($reservation, $validated, $request, $quantity, $unitPrice, $totalAmount): FolioCharge {
            /** @var Reservation $lockedReservation */
            $lockedReservation = Reservation::query()
                ->whereKey($reservation->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReservation->status === ReservationStatus::CheckedOut) {
                throw ValidationException::withMessages([
                    'charge' => 'Charges cannot be added to a checked-out reservation. The guest folio is locked.',
                ]);
            }

            if ($lockedReservation->status === ReservationStatus::Cancelled) {
                throw ValidationException::withMessages([
                    'charge' => 'Charges cannot be added to a cancelled reservation.',
                ]);
            }

            return $lockedReservation->charges()->create([
                'charge_category' => FolioChargeCategory::from($validated['charge_category']),
                'description' => trim($validated['description']),
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'total_amount' => $totalAmount,
                'charge_date' => ! empty($validated['charge_date']) ? Carbon::parse($validated['charge_date']) : Carbon::now(),
                'created_by_user_id' => $request->user()?->id,
                'notes' => ! empty($validated['notes']) ? trim($validated['notes']) : null,
                'status' => FolioChargeStatus::Active,
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __("Charge of ₱{$charge->total_amount} ({$charge->description}) added to folio."),
        ]);

        return back();
    }
}
