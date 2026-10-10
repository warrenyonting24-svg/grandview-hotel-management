<?php

namespace App\Http\Requests;

use App\Models\Reservation;
use App\Models\Room;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateRoomRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('rooms.update') ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'room_number' => [
                'required',
                'string',
                'max:20',
                Rule::unique('rooms', 'room_number')->ignore($this->route('room')),
            ],
            'room_type' => ['required', Rule::enum(RoomType::class)],
            'floor' => ['required', 'integer', 'min:1'],
            'capacity' => ['required', 'integer', 'min:1'],
            'price_per_night' => ['required', 'numeric', 'min:0'],
            'status' => ['required', Rule::enum(RoomStatus::class)],
            'description' => ['nullable', 'string', 'max:2000'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'is_active' => ['required', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $room = $this->route('room');

            if (! ($room instanceof Room) || ! $this->filled('status')) {
                return;
            }

            $hasCheckedInReservation = Reservation::query()
                ->where('room_id', $room->id)
                ->where('status', ReservationStatus::CheckedIn)
                ->exists();

            if ($hasCheckedInReservation && $this->input('status') !== RoomStatus::Occupied->value) {
                $validator->errors()->add('status', 'A room with an active stay must remain occupied until checkout.');
            }

            if (! $hasCheckedInReservation && $this->input('status') === RoomStatus::Occupied->value) {
                $validator->errors()->add('status', 'A room can only become occupied through guest check-in.');
            }
        });
    }
}
