<?php

namespace App\Http\Controllers;

use App\Mail\ContactInquiryMail;
use App\Models\Room;
use App\Models\RoomType;
use App\Models\SystemSetting;
use App\RoomStatus;
use App\Services\RoomAvailabilityService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class PublicSiteController extends Controller
{
    public function __construct(
        private RoomAvailabilityService $roomAvailability,
    ) {}

    public function home(): Response
    {
        $roomTypes = $this->loadPublicRoomTypes();

        $featuredRooms = Room::query()
            ->where('is_active', true)
            ->where('status', RoomStatus::Available)
            ->orderBy('price_per_night')
            ->get();

        return Inertia::render('welcome', [
            'roomTypes' => $roomTypes,
            'rooms' => $featuredRooms,
        ]);
    }

    public function about(): Response
    {
        return Inertia::render('public/about', [
            'roomTypes' => $this->loadPublicRoomTypes(),
        ]);
    }

    public function rooms(Request $request): Response
    {
        $filters = $request->validate([
            'type' => ['nullable', 'string', 'max:100'],
            'guests' => ['nullable', 'integer', 'min:1', 'max:20'],
        ]);

        $roomTypes = $this->loadPublicRoomTypes();

        $rooms = Room::query()
            ->with(['roomType.amenities', 'roomType.images'])
            ->where('is_active', true)
            ->where('status', RoomStatus::Available)
            ->when($filters['type'] ?? null, function ($query, string $slug): void {
                $query->whereHas('roomType', fn ($q) => $q->where('slug', $slug));
            })
            ->when($filters['guests'] ?? null, fn ($query, int $guests) => $query->where('capacity', '>=', $guests))
            ->orderBy('price_per_night')
            ->orderBy('room_number')
            ->get();

        return Inertia::render('public/rooms', [
            'roomTypes' => $roomTypes,
            'rooms' => $rooms,
            'filters' => $filters,
        ]);
    }

    public function roomType(RoomType $roomType): Response
    {
        abort_unless($roomType->is_active, 404);

        $roomType->load(['amenities', 'images']);

        $rooms = $roomType->rooms()
            ->where('is_active', true)
            ->where('status', RoomStatus::Available)
            ->orderBy('price_per_night')
            ->orderBy('room_number')
            ->get();

        return Inertia::render('public/room-details', [
            'roomType' => $roomType,
            'rooms' => $rooms,
        ]);
    }

    public function availability(Request $request): Response
    {
        $today = Carbon::today()->toDateString();
        $defaultCheckOut = Carbon::tomorrow()->toDateString();

        $validated = $request->validate([
            'check_in_date' => ['nullable', 'date', 'after_or_equal:today'],
            'check_out_date' => ['nullable', 'date', 'after:check_in_date'],
            'guests' => ['nullable', 'integer', 'min:1', 'max:20'],
            'room_type_id' => ['nullable', 'integer', 'exists:room_types,id'],
        ]);

        $checkIn = $validated['check_in_date'] ?? $today;
        $checkOut = $validated['check_out_date'] ?? (Carbon::parse($checkIn)->addDay()->toDateString());
        if (Carbon::parse($checkOut)->lte(Carbon::parse($checkIn))) {
            $checkOut = Carbon::parse($checkIn)->addDay()->toDateString();
        }

        $guests = isset($validated['guests']) ? (int) $validated['guests'] : 1;
        $roomTypeId = isset($validated['room_type_id']) ? (int) $validated['room_type_id'] : null;

        $availableRooms = $this->roomAvailability->availableRooms($checkIn, $checkOut, $guests, $roomTypeId);
        $nights = max(1, (int) Carbon::parse($checkIn)->diffInDays(Carbon::parse($checkOut)));

        return Inertia::render('public/availability', [
            'availableRooms' => $availableRooms,
            'roomTypes' => $this->loadPublicRoomTypes(),
            'nights' => $nights,
            'filters' => [
                'check_in_date' => $checkIn,
                'check_out_date' => $checkOut,
                'guests' => $guests,
                'room_type_id' => $roomTypeId,
            ],
        ]);
    }

    public function contact(): Response
    {
        return Inertia::render('public/contact');
    }

    public function sendContact(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'subject' => ['required', 'string', 'max:150'],
            'message' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        $recipient = SystemSetting::getValue('contact_email') ?: config('mail.from.address');

        if ($recipient) {
            Mail::to($recipient)->send(new ContactInquiryMail(
                senderName: $validated['name'],
                senderEmail: $validated['email'],
                senderPhone: $validated['phone'] ?? null,
                subjectLine: $validated['subject'],
                messageBody: $validated['message'],
            ));
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Thank you for your message. Our reservation team will respond shortly.'),
        ]);

        return back();
    }

    /**
     * @return Collection<int, RoomType>
     */
    private function loadPublicRoomTypes()
    {
        return RoomType::query()
            ->active()
            ->with(['amenities', 'images'])
            ->withCount(['rooms' => fn ($q) => $q->where('is_active', true)->where('status', RoomStatus::Available)])
            ->withMin(['rooms' => fn ($q) => $q->where('is_active', true)], 'price_per_night')
            ->withMax(['rooms' => fn ($q) => $q->where('is_active', true)], 'capacity')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();
    }
}
