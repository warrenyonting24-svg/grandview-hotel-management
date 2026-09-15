<?php

namespace App\Http\Requests;

use App\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreStaffRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->isSuperAdmin() || $this->user()?->isAdmin();
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $allowedRoles = $this->allowedRoles();

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['required', 'string', Password::defaults(), 'confirmed'],
            'role' => ['required', Rule::in($allowedRoles)],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * Get the allowed role values for the requesting user.
     *
     * @return list<string>
     */
    private function allowedRoles(): array
    {
        if ($this->user()?->isSuperAdmin()) {
            return [
                UserRole::SuperAdmin->value,
                UserRole::Admin->value,
                UserRole::Customer->value,
            ];
        }

        return [UserRole::Admin->value];
    }
}
