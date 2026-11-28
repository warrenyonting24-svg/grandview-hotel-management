<?php

namespace App\Http\Requests;

use App\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

class StoreStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('staff.create') ?? false;
    }

    /**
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
            'permissions.*' => ['string', 'exists:permissions,name'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $actor = $this->user();

            if (! $actor) {
                return;
            }

            if ($this->input('role') === UserRole::Administrator->value && ! $actor->isAdministrator()) {
                $validator->errors()->add('role', 'Only an Administrator may assign the Administrator role.');
            }

            if (! $actor->isAdministrator() && $this->has('permissions') && is_array($this->input('permissions'))) {
                $actorPerms = $actor->getAllPermissions()->pluck('name')->all();
                $forbidden = array_diff($this->input('permissions'), $actorPerms);
                if (! empty($forbidden)) {
                    $validator->errors()->add('permissions', 'You cannot grant permissions that are not assigned to your own account.');
                }
            }
        });
    }

    /**
     * @return list<string>
     */
    private function allowedRoles(): array
    {
        if ($this->user()?->isAdministrator()) {
            return array_map(fn (UserRole $role) => $role->value, UserRole::activeCases());
        }

        return [
            UserRole::ReservationStaff->value,
            UserRole::Customer->value,
        ];
    }
}
