<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreRoomRequest;
use App\Http\Requests\UpdateRoomRequest;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomType as RoomTypeModel;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use App\Services\RoomAvailabilityService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RoomController extends Controller
{
    public function __construct(private RoomAvailabilityService $roomAvailability) {}

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:50'],
            'room_type' => ['nullable', Rule::enum(RoomType::class)],
            'status' => ['nullable', Rule::enum(RoomStatus::class)],
            'active' => ['nullable', 'boolean'],
            'check_in_date' => ['nullable', 'date', 'after_or_equal:today'],
            'check_out_date' => ['nullable', 'date', 'after:check_in_date'],
        ]);

        $isCustomer = $request->user()->isCustomer();
        $checkInDate = $filters['check_in_date'] ?? now()->toDateString();
        $checkOutDate = $filters['check_out_date'] ?? now()->addDay()->toDateString();
        $availableRoomIds = $isCustomer
            ? $this->roomAvailability->availableRooms($checkInDate, $checkOutDate)->pluck('id')->all()
            : [];
        $rooms = Room::query()
            ->when($isCustomer, fn ($query) => $query->where('is_active', true))
            ->search($filters['search'] ?? null)
            ->when($filters['room_type'] ?? null, fn ($query, string $roomType) => $query->where('room_type', $roomType))
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->when(array_key_exists('active', $filters), fn ($query) => $query->where('is_active', (bool) $filters['active']))
            ->orderBy('room_number')
            ->paginate(15)
            ->withQueryString();

        if ($isCustomer) {
            $rooms->getCollection()->each(function (Room $room) use ($availableRoomIds): void {
                $room->setAttribute('is_available_for_dates', in_array($room->id, $availableRoomIds, true));
            });
        } else {
            $roomIds = $rooms->getCollection()->pluck('id');
            $reservations = Reservation::query()
                ->whereIn('room_id', $roomIds)
                ->whereIn('status', [
                    ReservationStatus::Pending,
                    ReservationStatus::Confirmed,
                ])
                ->whereDate('check_out_date', '>=', $checkInDate)
                ->with('guest')
                ->orderBy('check_in_date')
                ->get()
                ->groupBy('room_id');

            $rooms->getCollection()->each(function (Room $room) use ($reservations, $checkInDate): void {
                $context = $this->roomAvailability->reservationContext(
                    $reservations->get($room->id, collect()),
                    $checkInDate,
                );
                $room->setAttribute('current_reservation', $context['current']);
                $room->setAttribute('upcoming_reservation', $context['upcoming']);
            });
        }

        return Inertia::render('rooms/index', [
            'rooms' => $rooms,
            'filters' => $filters,
            'roomTypes' => RoomType::cases(),
            'statuses' => RoomStatus::cases(),
            'canManage' => $request->user()->isAdministrator(),
            'isCustomer' => $isCustomer,
            'dates' => [
                'check_in_date' => $checkInDate,
                'check_out_date' => $checkOutDate,
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('rooms/create', [
            'roomTypes' => RoomType::cases(),
            'roomTypeModels' => RoomTypeModel::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name', 'slug']),
            'statuses' => RoomStatus::cases(),
        ]);
    }

    public function store(StoreRoomRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $image = $validated['image'] ?? null;
        unset($validated['image']);

        if (empty($validated['room_type_id']) && ! empty($validated['room_type'])) {
            $validated['room_type_id'] = RoomTypeModel::query()->where('slug', $validated['room_type'])->value('id');
        } elseif (! empty($validated['room_type_id']) && empty($validated['room_type'])) {
            $slug = (string) RoomTypeModel::query()->whereKey($validated['room_type_id'])->value('slug');
            $validated['room_type'] = (RoomType::tryFrom($slug) ?? RoomType::Suite)->value;
        }

        if ($image instanceof UploadedFile) {
            $validated['image_path'] = $image->store('rooms', 'public');
        }

        Room::create($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room created.')]);

        return to_route('rooms.index');
    }

    public function edit(Room $room): Response
    {
        return Inertia::render('rooms/edit', [
            'room' => $room,
            'roomTypes' => RoomType::cases(),
            'roomTypeModels' => RoomTypeModel::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name', 'slug']),
            'statuses' => RoomStatus::cases(),
        ]);
    }

    public function update(UpdateRoomRequest $request, Room $room): RedirectResponse
    {
        $validated = $request->validated();
        $image = $validated['image'] ?? null;
        unset($validated['image']);

        if (empty($validated['room_type_id']) && ! empty($validated['room_type'])) {
            $validated['room_type_id'] = RoomTypeModel::query()->where('slug', $validated['room_type'])->value('id');
        } elseif (! empty($validated['room_type_id']) && empty($validated['room_type'])) {
            $slug = (string) RoomTypeModel::query()->whereKey($validated['room_type_id'])->value('slug');
            $validated['room_type'] = (RoomType::tryFrom($slug) ?? RoomType::Suite)->value;
        }

        if ($image instanceof UploadedFile) {
            $oldImagePath = $room->image_path;
            $validated['image_path'] = $image->store('rooms', 'public');
            $room->update($validated);

            if ($oldImagePath) {
                Storage::disk('public')->delete($oldImagePath);
            }
        } else {
            $room->update($validated);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room updated.')]);

        return to_route('rooms.index');
    }
}
