<?php

namespace App\Http\Requests;

use App\Models\Payment;
use App\Models\Reservation;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePaymentRequest extends FormRequest
{
    /**
     * Maximum proof-of-payment attachment size in kilobytes (5 MB).
     */
    public const MAX_PROOF_KILOBYTES = 5120;

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('payment.create') ?? false;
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
            'amount' => ['required', 'numeric', 'gt:0', 'max:99999999.99', 'decimal:0,2'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'payment_date' => ['required', 'date', 'before_or_equal:today'],
            'reference_number' => [
                'nullable',
                'string',
                'max:100',
                Rule::requiredIf(fn (): bool => $this->boolean('requires_verification')),
            ],
            'notes' => ['nullable', 'string', 'max:2000'],
            'requires_verification' => ['nullable', 'boolean'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.self::MAX_PROOF_KILOBYTES],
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
            'amount.decimal' => 'Payment amount may have at most two decimal places.',
            'payment_date.before_or_equal' => 'Payment date cannot be in the future.',
            'reference_number.required' => 'A transaction reference is required when the payment is queued for verification.',
            'proof.mimes' => 'Proof of payment must be a JPG, PNG, WebP, or PDF file.',
            'proof.max' => 'Proof of payment may not be larger than 5 MB.',
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($this->filled('reservation_id')) {
                $reservation = Reservation::query()->find($this->input('reservation_id'));

                if ($reservation instanceof Reservation) {
                    if ($reservation->status === ReservationStatus::Cancelled) {
                        $validator->errors()->add('reservation_id', 'Cancelled reservations cannot accept new payments.');

                        return;
                    }

                    if ($this->filled('amount') && is_numeric($this->input('amount'))) {
                        $amount = bcadd((string) $this->input('amount'), '0.00', 2);
                        $remaining = bcadd((string) $reservation->remaining_balance, '0.00', 2);
                        $pending = bcadd((string) $reservation->payments()->where('status', PaymentStatus::Pending)->sum('amount'), '0.00', 2);
                        $permitted = bcsub($remaining, $pending, 2);

                        if (bccomp($amount, $remaining, 2) > 0) {
                            $validator->errors()->add(
                                'amount',
                                'Payment amount cannot exceed the remaining balance of ₱'.number_format((float) $remaining, 2).'.'
                            );
                        } elseif (bccomp($amount, $permitted, 2) > 0) {
                            $validator->errors()->add(
                                'amount',
                                'Payment amount cannot exceed ₱'.number_format(max(0, (float) $permitted), 2).' because ₱'.number_format((float) $pending, 2).' is already awaiting verification for this reservation.'
                            );
                        }
                    }
                }
            }

            if ($this->filled('reference_number')) {
                $duplicate = Payment::query()
                    ->where('reference_number', $this->input('reference_number'))
                    ->whereNotIn('status', [PaymentStatus::Rejected, PaymentStatus::Voided])
                    ->exists();

                if ($duplicate) {
                    $validator->errors()->add('reference_number', 'This transaction reference has already been used for another payment.');
                }
            }
        });
    }
}
