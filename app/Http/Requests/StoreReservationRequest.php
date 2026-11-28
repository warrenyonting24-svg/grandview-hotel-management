<?php

namespace App\Http\Requests;

use App\GuestIdType;
use App\Models\Guest;
use App\Models\Reservation;
use App\Models\Room;
use App\PaymentMethod;
use App\RoomStatus;
use Carbon\Carbon;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreReservationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('reservations.create') ?? false;
    }

    /**
     * Prepare inputs for validation.
     */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'guest_mode' => $this->input('guest_mode', 'existing'),
            'children' => $this->input('children') ?: 0,
            'amount_paid' => $this->input('amount_paid') ?: 0,
            'payment_date' => $this->input('payment_date') ?: now()->toDateString(),
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'guest_mode' => ['required', 'string', Rule::in(['existing', 'new'])],
            'guest_id' => ['nullable', 'integer', 'exists:guests,id', 'required_if:guest_mode,existing'],
            'room_id' => ['required', 'integer', 'exists:rooms,id'],
            'check_in_date' => ['required', 'date'],
            'check_out_date' => ['required', 'date', 'after:check_in_date'],
            'adults' => ['required', 'integer', 'min:1'],
            'children' => ['nullable', 'integer', 'min:0'],
            'guest_first_name' => ['required_if:guest_mode,new', 'nullable', 'string', 'max:100'],
            'guest_last_name' => ['required_if:guest_mode,new', 'nullable', 'string', 'max:100'],
            'guest_email' => ['nullable', 'email', 'max:255'],
            'guest_phone' => ['nullable', 'string', 'max:30'],
            'guest_address' => ['nullable', 'string', 'max:255'],
            'guest_city' => ['nullable', 'string', 'max:100'],
            'guest_country' => ['nullable', 'string', 'max:100'],
            'guest_id_type' => ['nullable', Rule::enum(GuestIdType::class)],
            'guest_id_number' => ['nullable', 'string', 'max:100'],
            'guest_date_of_birth' => ['nullable', 'date', 'before_or_equal:today'],
            'guest_notes' => ['nullable', 'string', 'max:2000'],
            'amount_paid' => ['required', 'numeric', 'min:0'],
            'payment_method' => ['nullable', Rule::enum(PaymentMethod::class)],
            'payment_date' => ['required', 'date'],
            'reference_number' => ['nullable', 'string', 'max:255'],
            'payment_notes' => ['nullable', 'string', 'max:2000'],
            'confirm_duplicate' => ['nullable', 'boolean'],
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
            if ($this->filled('guest_id')) {
                $guest = Guest::query()->find($this->input('guest_id'));
                if ($guest instanceof Guest && ! $guest->is_active) {
                    $validator->errors()->add('guest_id', 'Inactive guests cannot be reserved.');
                }
            }

            if ($this->filled('room_id')) {
                $room = Room::query()->find($this->input('room_id'));
                if ($room instanceof Room) {
                    if (! $room->is_active) {
                        $validator->errors()->add('room_id', 'The selected room is inactive.');
                    } elseif ($room->status === RoomStatus::Maintenance) {
                        $validator->errors()->add('room_id', 'The selected room is currently under maintenance.');
                    } elseif ($this->filled('adults')) {
                        $totalGuests = (int) $this->input('adults') + (int) ($this->input('children') ?? 0);
                        if ($totalGuests > $room->capacity) {
                            $validator->errors()->add('adults', "Room {$room->room_number} accommodates at most {$room->capacity} guest(s).");
                        }
                    }
                }
            }

            if ($this->filled(['room_id', 'check_in_date', 'check_out_date']) &&
                $this->input('check_out_date') > $this->input('check_in_date')) {
                $isOverlapping = Reservation::overlapping(
                    (int) $this->input('room_id'),
                    (string) $this->input('check_in_date'),
                    (string) $this->input('check_out_date')
                )->exists();

                if ($isOverlapping) {
                    $validator->errors()->add('room_id', 'The selected room is not available for the specified dates.');
                }
            }

            if ($this->filled('amount_paid') && is_numeric($this->input('amount_paid')) &&
                $this->filled(['room_id', 'check_in_date', 'check_out_date'])) {
                $room = Room::query()->find($this->input('room_id'));
                $checkIn = Carbon::parse($this->input('check_in_date'));
                $checkOut = Carbon::parse($this->input('check_out_date'));
                $pricePerNight = $room instanceof Room ? (float) $room->price_per_night : 0.0;
                $total = $pricePerNight * $checkIn->diffInDays($checkOut);

                if ((float) $this->input('amount_paid') > round($total, 2)) {
                    $validator->errors()->add('amount_paid', 'Amount paid cannot exceed the total amount.');
                }
            }

            if ((float) $this->input('amount_paid', 0) > 0 && ! $this->filled('payment_method')) {
                $validator->errors()->add('payment_method', 'Payment method is required when an amount is paid.');
            }
        });
    }
}
