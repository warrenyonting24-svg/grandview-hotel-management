<?php

namespace App\Http\Requests;

use App\Models\Guest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateGuestStayDetailsRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $guest = $this->route('guest');

        return $guest instanceof Guest
            ? ($this->user()?->can('updateStayDetails', $guest) ?? false)
            : ($this->user()?->can('guests.update_stay_details') ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     * Only operational notes and stay preferences may be submitted.
     * Sensitive personal info (legal names, email, phone, ID numbers) is strictly disallowed.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
