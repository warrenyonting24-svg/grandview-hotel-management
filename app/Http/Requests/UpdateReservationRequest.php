<?php

namespace App\Http\Requests;

use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\ReservationStatus;
use App\UserRole;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateReservationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $authorizedRole = in_array($this->user()?->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
        ], true);

        if (! $authorizedRole) {
            return false;
        }

        /** @var Reservation|null $reservation */
        $reservation = $this->route('reservation');

        if ($reservation && $reservation->status === ReservationStatus::Cancelled) {
            return false;
        }

        return true;
    }

    /**
     * Prepare inputs for validation.
     */
    protected function prepareForValidation(): void
    {
        if ($this->has('children') && ($this->input('children') === null || $this->input('children') === '')) {
            $this->merge(['children' => 0]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'guest_id' => ['required', 'integer', 'exists:guests,id'],
            'room_id' => ['required', 'integer', 'exists:rooms,id'],
            'check_in_date' => ['required', 'date'],
            'check_out_date' => ['required', 'date', 'after:check_in_date'],
            'adults' => ['required', 'integer', 'min:1'],
            'children' => ['nullable', 'integer', 'min:0'],
            'special_requests' => ['nullable', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Reservation|null $reservation */
            $reservation = $this->route('reservation');

            if ($this->filled('guest_id')) {
                $guest = Guest::find($this->input('guest_id'));
                if ($guest && ! $guest->is_active) {
                    $validator->errors()->add('guest_id', 'Inactive guests cannot be reserved.');
                }
            }

            if ($this->filled('room_id')) {
                $room = Room::find($this->input('room_id'));
                if ($room && ! $room->is_active) {
                    $validator->errors()->add('room_id', 'Inactive rooms cannot be reserved.');
                }
            }

            if ($this->filled(['room_id', 'check_in_date', 'check_out_date']) &&
                $this->input('check_out_date') > $this->input('check_in_date')) {
                $isOverlapping = Reservation::overlapping(
                    (int) $this->input('room_id'),
                    (string) $this->input('check_in_date'),
                    (string) $this->input('check_out_date'),
                    $reservation?->id
                )->exists();

                if ($isOverlapping) {
                    $validator->errors()->add('room_id', 'The selected room is not available for the specified dates.');
                }
            }
        });
    }
}
