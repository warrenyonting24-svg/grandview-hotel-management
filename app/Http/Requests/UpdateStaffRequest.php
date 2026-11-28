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
    public function authorize(): bool
    {
        /** @var User $target */
        $target = $this->route('user');
        $actor = $this->user();

        if (! $actor) {
            return false;
        }

        if ($target->isAdministrator() && ! $actor->isAdministrator()) {
            return false;
        }

        return $actor->can('staff.update');
    }

    /**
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
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var User $target */
            $target = $this->route('user');
            $actor = $this->user();

            if (! $actor) {
                return;
            }

            if ($this->input('role') === UserRole::Administrator->value && ! $actor->isAdministrator()) {
                $validator->errors()->add('role', 'Only Administrators can assign the Administrator role.');
            }

            if (! $actor->isAdministrator() && $this->has('permissions') && is_array($this->input('permissions'))) {
                $actorPerms = $actor->getAllPermissions()->pluck('name')->all();
                $forbidden = array_diff($this->input('permissions'), $actorPerms);
                if (! empty($forbidden)) {
                    $validator->errors()->add('permissions', 'You cannot grant permissions that are not assigned to your own account.');
                }
            }

            // Protect the last active Administrator from demotion or deactivation
            if ($target->isAdministrator() && $target->is_active) {
                $activeAdminCount = User::where('role', UserRole::Administrator)
                    ->where('is_active', true)
                    ->count();

                if ($activeAdminCount <= 1) {
                    if ($this->has('is_active') && ! $this->boolean('is_active')) {
                        $validator->errors()->add(
                            'is_active',
                            'Cannot deactivate the only remaining active administrator account.',
                        );
                    }

                    if ($this->has('role') && $this->input('role') !== UserRole::Administrator->value) {
                        $validator->errors()->add(
                            'role',
                            'Cannot demote the only remaining active administrator account.',
                        );
                    }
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
