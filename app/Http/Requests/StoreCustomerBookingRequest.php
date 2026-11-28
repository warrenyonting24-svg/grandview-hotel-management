<?php

namespace App\Http\Requests;

use App\GuestIdType;
use App\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCustomerBookingRequest extends FormRequest
{
    public const MAX_PROOF_KILOBYTES = 5120;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'room_id' => ['required', 'integer', 'exists:rooms,id'],
            'check_in_date' => ['required', 'date', 'after_or_equal:today'],
            'check_out_date' => ['required', 'date', 'after:check_in_date'],
            'adults' => ['required', 'integer', 'min:1'],
            'children' => ['nullable', 'integer', 'min:0'],
            'guest_first_name' => ['required', 'string', 'max:100'],
            'guest_last_name' => ['required', 'string', 'max:100'],
            'guest_email' => ['nullable', 'email', 'max:255'],
            'guest_phone' => ['nullable', 'string', 'max:30'],
            'guest_address' => ['nullable', 'string', 'max:255'],
            'guest_city' => ['nullable', 'string', 'max:100'],
            'guest_country' => ['nullable', 'string', 'max:100'],
            'guest_id_type' => ['nullable', Rule::enum(GuestIdType::class)],
            'guest_id_number' => ['nullable', 'string', 'max:100'],
            'guest_date_of_birth' => ['nullable', 'date', 'before_or_equal:today'],
            'guest_notes' => ['nullable', 'string', 'max:2000'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'reference_number' => [
                Rule::requiredIf(fn () => in_array($this->input('payment_method'), [
                    PaymentMethod::BankTransfer->value,
                    PaymentMethod::GCash->value,
                    PaymentMethod::Card->value,
                ], true)),
                'nullable',
                'string',
                'max:100',
            ],
            'payment_notes' => ['nullable', 'string', 'max:500'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.self::MAX_PROOF_KILOBYTES],
            'special_requests' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
