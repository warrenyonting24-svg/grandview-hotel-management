<?php

namespace App\Http\Requests;

use App\Models\User;
use App\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

class StoreStaffRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('staff.create') || $this->user()?->can('users.create') ?? false;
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
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($this->input('role') === UserRole::SuperAdmin->value) {
                if (! $this->user()?->isSuperAdmin()) {
                    $validator->errors()->add('role', 'Only the Super Administrator may assign privileged roles.');

                    return;
                }

                if (User::where('role', UserRole::SuperAdmin)->exists()) {
                    $validator->errors()->add('role', 'Only one Super Administrator account is permitted in the system.');
                }
            }
        });
    }

    /**
     * Get the allowed role values for the requesting user.
     *
     * @return list<string>
     */
    private function allowedRoles(): array
    {
        if ($this->user()?->isSuperAdmin()) {
            return array_map(fn (UserRole $role) => $role->value, UserRole::activeCases());
        }

        return [
            UserRole::Manager->value,
            UserRole::FrontDesk->value,
            UserRole::Housekeeping->value,
            UserRole::Finance->value,
            UserRole::Admin->value,
            UserRole::Customer->value,
        ];
    }
}
