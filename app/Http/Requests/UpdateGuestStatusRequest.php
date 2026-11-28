<?php

namespace App\Http\Requests;

use App\Models\Guest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateGuestStatusRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $guest = $this->route('guest');

        return $guest instanceof Guest
            ? ($this->user()?->can('updateStatus', $guest) ?? false)
            : ($this->user()?->isAdministrator() || ($this->user()?->can('customers.disable') ?? false));
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'is_active' => ['required', 'boolean'],
        ];
    }
}
