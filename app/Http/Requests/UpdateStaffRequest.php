<?php

namespace App\Http\Requests;

use App\Models\User;
use App\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

class UpdateStaffRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        /** @var User $target */
        $target = $this->route('user');

        if (! $this->user()?->isSuperAdmin() && $target->isSuperAdmin()) {
            return false;
        }

        return $this->user()?->isSuperAdmin() || $this->user()?->isAdmin();
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var User $target */
        $target = $this->route('user');
        $allowedRoles = $this->allowedRoles();

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($target->id),
            ],
            'role' => ['required', Rule::in($allowedRoles)],
            'is_active' => ['boolean'],
            'password' => ['nullable', 'string', Password::defaults(), 'confirmed'],
        ];
    }

    /**
     * Configure the validator instance.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            /** @var User $target */
            $target = $this->route('user');

            if ($target->isSuperAdmin() && $target->is_active) {
                $activeSuperAdminCount = User::where('role', UserRole::SuperAdmin)
                    ->where('is_active', true)
                    ->count();

                if ($activeSuperAdminCount <= 1) {
                    if ($this->has('is_active') && ! $this->boolean('is_active')) {
                        $validator->errors()->add(
                            'is_active',
                            'Cannot deactivate the only remaining active super admin account.',
                        );
                    }

                    if ($this->has('role') && $this->input('role') !== UserRole::SuperAdmin->value) {
                        $validator->errors()->add(
                            'role',
                            'Cannot change the role of the only remaining active super admin account.',
                        );
                    }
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
            return [
                UserRole::SuperAdmin->value,
                UserRole::Admin->value,
                UserRole::Customer->value,
            ];
        }

        return [UserRole::Admin->value];
    }
}
