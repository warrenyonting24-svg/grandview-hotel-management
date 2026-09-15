<?php

namespace App\Http\Requests;

use App\Models\Reservation;
use App\PaymentMethod;
use App\ReservationStatus;
use App\UserRole;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePaymentRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return in_array($this->user()?->role, [
            UserRole::SuperAdmin,
            UserRole::Admin,
        ], true);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'reservation_id' => ['required', 'integer', 'exists:reservations,id'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'payment_date' => ['required', 'date'],
            'reference_number' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * Get the error messages for the defined validation rules.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'amount.gt' => 'Payment amount must be greater than zero.',
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($this->filled('reservation_id')) {
                $reservation = Reservation::find($this->input('reservation_id'));

                if ($reservation) {
                    if ($reservation->status === ReservationStatus::Cancelled) {
                        $validator->errors()->add('reservation_id', 'Cancelled reservations cannot accept new payments.');

                        return;
                    }

                    if ($this->filled('amount') && is_numeric($this->input('amount'))) {
                        $amount = (float) $this->input('amount');
                        $remaining = (float) $reservation->remaining_balance;

                        if (round($amount, 2) > round($remaining, 2)) {
                            $validator->errors()->add(
                                'amount',
                                'Payment amount cannot exceed the remaining balance of ₱'.number_format($remaining, 2).'.'
                            );
                        }
                    }
                }
            }
        });
    }
}
