<?php

namespace Database\Seeders;

use App\GuestIdType;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use App\UserRole;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoDataSeeder extends Seeder
{
    private const DEMO_PASSWORD = 'GrandviewDemo!2026';

    public function run(): void
    {
        $this->removeLegacyDemoRecords();

        $users = $this->seedUsers();
        $rooms = $this->seedRooms();
        $guests = $this->seedGuests();

        $reservations = $this->seedReservations($users, $rooms, $guests);
        $this->seedPayments($reservations);
        $this->syncRoomStatuses($rooms);
    }

    /**
     * Remove only records created by the previous version of this demo seeder.
     */
    private function removeLegacyDemoRecords(): void
    {
        $legacyReservations = Reservation::query()
            ->where('reservation_number', 'like', 'RES-DEMO-%')
            ->pluck('id');

        if ($legacyReservations->isNotEmpty()) {
            Payment::query()->whereIn('reservation_id', $legacyReservations)->delete();
            Reservation::query()->whereIn('id', $legacyReservations)->delete();
        }

        Payment::query()->where('payment_number', 'like', 'PAY-DEMO-%')->delete();

        Room::query()
            ->whereIn('room_number', ['301', '302', '303', '401', '402', '403'])
            ->whereDoesntHave('reservations')
            ->delete();

        Guest::query()
            ->where('email', 'like', '%@grandview.test')
            ->whereDoesntHave('reservations')
            ->whereNotIn('email', [
                'sofia.ramirez@grandview.test',
                'daniel.cruz@grandview.test',
                'amelia.tan@grandview.test',
                'lucas.bennett@grandview.test',
                'maya.villanueva@grandview.test',
                'ethan.mendoza@grandview.test',
            ])
            ->delete();

        User::query()->whereIn('email', [
            'superadmin@grandview.test',
            'manager@grandview.test',
            'miguel.reyes@grandview.test',
        ])->delete();
    }

    /**
     * @return array<string, User>
     */
    private function seedUsers(): array
    {
        $definitions = [
            ['key' => 'super_admin', 'name' => 'Warren Yonting', 'email' => 'warrenyonting24@gmail.com', 'role' => UserRole::SuperAdmin],
            ['key' => 'admin', 'name' => 'Warren Yonting', 'email' => 'warrenyonting71@gmail.com', 'role' => UserRole::Admin],
            ['key' => 'front_desk', 'name' => 'Grandview Front Desk', 'email' => 'frontdesk@grandview.test', 'role' => UserRole::FrontDesk],
            ['key' => 'customer_1', 'name' => 'Warren Yonting', 'email' => 'yontingwarren88@gmail.com', 'role' => UserRole::Customer],
            ['key' => 'customer_2', 'name' => 'Atwo Customer', 'email' => 'atwo6140@gmail.com', 'role' => UserRole::Customer],
            ['key' => 'customer_3', 'name' => 'Sofia Ramirez', 'email' => 'sofia.ramirez@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_4', 'name' => 'Daniel Cruz', 'email' => 'daniel.cruz@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_5', 'name' => 'Amelia Tan', 'email' => 'amelia.tan@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_6', 'name' => 'Lucas Bennett', 'email' => 'lucas.bennett@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_7', 'name' => 'Maya Villanueva', 'email' => 'maya.villanueva@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_8', 'name' => 'Ethan Mendoza', 'email' => 'ethan.mendoza@grandview.test', 'role' => UserRole::Customer],
        ];

        $users = [];

        foreach ($definitions as $definition) {
            $users[$definition['key']] = User::query()->updateOrCreate(
                ['email' => $definition['email']],
                [
                    'name' => $definition['name'],
                    'role' => $definition['role'],
                    'is_active' => true,
                    'email_verified_at' => now(),
                    'password' => Hash::make(self::DEMO_PASSWORD),
                ],
            );
        }

        return $users;
    }

    /**
     * @return array<int, Room>
     */
    private function seedRooms(): array
    {
        $definitions = [
            ['number' => '101', 'type' => RoomType::Single, 'floor' => 1, 'capacity' => 1, 'rate' => 2800, 'status' => RoomStatus::Occupied, 'description' => 'A quiet single room with a comfortable bed and practical workspace.', 'image_path' => 'rooms/101.svg'],
            ['number' => '102', 'type' => RoomType::Twin, 'floor' => 1, 'capacity' => 2, 'rate' => 3200, 'status' => RoomStatus::Occupied, 'description' => 'A bright twin room with two comfortable beds for shared stays.', 'image_path' => 'rooms/102.svg'],
            ['number' => '103', 'type' => RoomType::Double, 'floor' => 1, 'capacity' => 2, 'rate' => 3600, 'status' => RoomStatus::Cleaning, 'description' => 'A welcoming double room for short city stays and weekend visits.', 'image_path' => 'rooms/103.svg'],
            ['number' => '104', 'type' => RoomType::Double, 'floor' => 1, 'capacity' => 2, 'rate' => 3900, 'status' => RoomStatus::Available, 'description' => 'A comfortable double room with a calm Grandview interior.', 'image_path' => 'rooms/104.svg'],
            ['number' => '105', 'type' => RoomType::Deluxe, 'floor' => 1, 'capacity' => 3, 'rate' => 4800, 'status' => RoomStatus::Occupied, 'description' => 'A generous deluxe room suited to families and longer stays.', 'image_path' => 'rooms/105.svg'],
            ['number' => '201', 'type' => RoomType::Deluxe, 'floor' => 2, 'capacity' => 2, 'rate' => 5200, 'status' => RoomStatus::Reserved, 'description' => 'A spacious deluxe room with a refined sleeping area and seating nook.', 'image_path' => 'rooms/201.svg'],
            ['number' => '202', 'type' => RoomType::Deluxe, 'floor' => 2, 'capacity' => 3, 'rate' => 5600, 'status' => RoomStatus::Reserved, 'description' => 'A larger deluxe room with extra space for business or leisure travel.', 'image_path' => 'rooms/202.svg'],
            ['number' => '203', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 4, 'rate' => 7800, 'status' => RoomStatus::Available, 'description' => 'A family suite with separate living and sleeping areas.', 'image_path' => 'rooms/203.svg'],
            ['number' => '204', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 3, 'rate' => 6800, 'status' => RoomStatus::Available, 'description' => 'A junior suite with a generous sitting area and quiet outlook.', 'image_path' => 'rooms/204.svg'],
            ['number' => '205', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 4, 'rate' => 10500, 'status' => RoomStatus::Maintenance, 'description' => 'The Grand Suite, temporarily held for scheduled maintenance.', 'image_path' => 'rooms/205.svg'],
        ];

        $rooms = [];

        foreach ($definitions as $definition) {
            $rooms[(int) $definition['number']] = Room::query()->updateOrCreate(
                ['room_number' => $definition['number']],
                [
                    'room_type' => $definition['type'],
                    'floor' => $definition['floor'],
                    'capacity' => $definition['capacity'],
                    'price_per_night' => $definition['rate'],
                    'status' => $definition['status'],
                    'description' => $definition['description'],
                    'image_path' => $definition['image_path'] ?? null,
                    'is_active' => true,
                ],
            );
        }

        return $rooms;
    }

    /**
     * @return array<string, Guest>
     */
    private function seedGuests(): array
    {
        $people = [
            ['sofia', 'Sofia', 'Ramirez', 'sofia.ramirez@grandview.test', 'Makati'],
            ['atwo', 'Atwo', 'Customer', 'atwo.customer@grandview.test', 'Manila'],
            ['daniel', 'Daniel', 'Cruz', 'daniel.cruz@grandview.test', 'Quezon City'],
            ['amelia', 'Amelia', 'Tan', 'amelia.tan@grandview.test', 'Pasig'],
            ['lucas', 'Lucas', 'Bennett', 'lucas.bennett@grandview.test', 'Washington'],
            ['maya', 'Maya', 'Villanueva', 'maya.villanueva@grandview.test', 'Cebu City'],
            ['ethan', 'Ethan', 'Mendoza', 'ethan.mendoza@grandview.test', 'Taguig'],
            ['olivia', 'Olivia', 'Santos', 'olivia.santos@grandview.test', 'Manila'],
            ['noah', 'Noah', 'Reyes', 'noah.reyes@grandview.test', 'Mandaluyong'],
            ['isabella', 'Isabella', 'Garcia', 'isabella.garcia@grandview.test', 'Pasay'],
            ['james', 'James', 'Carter', 'james.carter@grandview.test', 'London'],
            ['emma', 'Emma', 'Wilson', 'emma.wilson@grandview.test', 'Sydney'],
            ['liam', 'Liam', 'Anderson', 'liam.anderson@grandview.test', 'San Francisco'],
            ['chloe', 'Chloe', 'Martin', 'chloe.martin@grandview.test', 'Paris'],
            ['benjamin', 'Benjamin', 'Lee', 'benjamin.lee@grandview.test', 'Cebu City'],
            ['grace', 'Grace', 'Thompson', 'grace.thompson@grandview.test', 'Davao City'],
        ];

        $guests = [];

        foreach ($people as $index => [$key, $first, $last, $email, $city]) {
            $guests[$key] = Guest::query()->updateOrCreate(
                ['email' => $email],
                [
                    'first_name' => $first,
                    'last_name' => $last,
                    'phone' => sprintf('+63 917 555 %04d', 101 + $index),
                    'address' => sprintf('%d Grandview Avenue', 10 + $index),
                    'city' => $city,
                    'country' => $city === 'London' || $city === 'Paris' || $city === 'Sydney' || $city === 'San Francisco' ? 'International' : 'Philippines',
                    'id_type' => $index % 2 === 0 ? GuestIdType::NationalId : GuestIdType::Passport,
                    'id_number' => sprintf('DEMO-GV-%04d', 1001 + $index),
                    'date_of_birth' => CarbonImmutable::today()->subYears(25 + $index)->subDays($index * 11)->toDateString(),
                    'notes' => $index === 4 ? 'Family booking.' : null,
                    'is_active' => true,
                ],
            );
        }

        return $guests;
    }

    /**
     * @param  array<string, User>  $users
     * @param  array<int, Room>  $rooms
     * @param  array<string, Guest>  $guests
     * @return array<string, Reservation>
     */
    private function seedReservations(array $users, array $rooms, array $guests): array
    {
        $today = CarbonImmutable::today();
        $definitions = [
            ['key' => 'past-01', 'guest' => 'sofia', 'customer' => 'customer_3', 'room' => '101', 'start' => -20, 'nights' => 2, 'status' => ReservationStatus::CheckedOut, 'adults' => 1, 'children' => 0],
            ['key' => 'past-02', 'guest' => 'daniel', 'customer' => 'customer_4', 'room' => '102', 'start' => -15, 'nights' => 3, 'status' => ReservationStatus::CheckedOut, 'adults' => 1, 'children' => 0],
            ['key' => 'past-03', 'guest' => 'amelia', 'customer' => 'customer_5', 'room' => '103', 'start' => -10, 'nights' => 2, 'status' => ReservationStatus::CheckedOut, 'adults' => 2, 'children' => 0],
            ['key' => 'past-04', 'guest' => 'lucas', 'customer' => 'customer_6', 'room' => '104', 'start' => -7, 'nights' => 3, 'status' => ReservationStatus::CheckedOut, 'adults' => 1, 'children' => 0],
            ['key' => 'current-01', 'guest' => 'sofia', 'customer' => 'customer_1', 'room' => '101', 'start' => -1, 'nights' => 3, 'status' => ReservationStatus::CheckedIn, 'adults' => 1, 'children' => 0],
            ['key' => 'current-02', 'guest' => 'atwo', 'customer' => 'customer_2', 'room' => '102', 'start' => -2, 'nights' => 4, 'status' => ReservationStatus::CheckedIn, 'adults' => 1, 'children' => 0],
            ['key' => 'departure-today', 'guest' => 'maya', 'customer' => 'customer_7', 'room' => '105', 'start' => -2, 'nights' => 2, 'status' => ReservationStatus::CheckedIn, 'adults' => 2, 'children' => 1],
            ['key' => 'arrival-today-01', 'guest' => 'ethan', 'customer' => 'customer_8', 'room' => '103', 'start' => 0, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 1, 'children' => 0],
            ['key' => 'arrival-today-02', 'guest' => 'olivia', 'customer' => null, 'room' => '104', 'start' => 0, 'nights' => 3, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-01', 'guest' => 'noah', 'customer' => null, 'room' => '201', 'start' => 3, 'nights' => 3, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-02', 'guest' => 'isabella', 'customer' => 'customer_1', 'room' => '202', 'start' => 7, 'nights' => 4, 'status' => ReservationStatus::Pending, 'adults' => 1, 'children' => 1],
            ['key' => 'upcoming-03', 'guest' => 'james', 'customer' => null, 'room' => '203', 'start' => 12, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-04', 'guest' => 'emma', 'customer' => 'customer_2', 'room' => '204', 'start' => 18, 'nights' => 5, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-05', 'guest' => 'liam', 'customer' => null, 'room' => '203', 'start' => 22, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'cancelled-01', 'guest' => 'chloe', 'customer' => 'customer_5', 'room' => '201', 'start' => 10, 'nights' => 2, 'status' => ReservationStatus::Cancelled, 'adults' => 1, 'children' => 0],
            ['key' => 'pending-02', 'guest' => 'benjamin', 'customer' => 'customer_3', 'room' => '204', 'start' => 28, 'nights' => 2, 'status' => ReservationStatus::Pending, 'adults' => 1, 'children' => 0],
            ['key' => 'past-05', 'guest' => 'grace', 'customer' => 'customer_4', 'room' => '105', 'start' => -30, 'nights' => 2, 'status' => ReservationStatus::CheckedOut, 'adults' => 2, 'children' => 0],
        ];

        $reservations = [];

        foreach ($definitions as $definition) {
            $checkIn = $today->addDays($definition['start']);
            $checkOut = $checkIn->addDays($definition['nights']);
            $room = $rooms[(int) $definition['room']];
            $customer = $definition['customer'] === null ? null : ($definition['customer'] === 'customer_2' ? $users['customer_2'] : $users[$definition['customer']]);
            $attributes = [
                'guest_id' => $guests[$definition['guest']]->id,
                'customer_id' => $customer?->id,
                'room_id' => $room->id,
                'check_in_date' => $checkIn->toDateString(),
                'check_out_date' => $checkOut->toDateString(),
                'adults' => $definition['adults'],
                'children' => $definition['children'],
                'status' => $definition['status'],
                'price_per_night' => $room->price_per_night,
                'number_of_nights' => $definition['nights'],
                'total_amount' => (float) $room->price_per_night * $definition['nights'],
                'special_requests' => $definition['status'] === ReservationStatus::CheckedIn ? 'Guest is currently in-house.' : null,
                'notes' => 'Demo seed: '.$definition['key'],
                'checked_in_at' => $definition['status'] === ReservationStatus::CheckedIn ? now()->subHours(4) : null,
                'checked_out_at' => $definition['status'] === ReservationStatus::CheckedOut ? $checkOut->setTime(11, 0) : null,
            ];

            $reservation = Reservation::query()->where('notes', 'Demo seed: '.$definition['key'])->first();
            $reservations[$definition['key']] = $reservation
                ? tap($reservation)->update($attributes)
                : Reservation::createWithGeneratedNumber($attributes);
        }

        return $reservations;
    }

    /**
     * @param  array<string, Reservation>  $reservations
     */
    private function seedPayments(array $reservations): void
    {
        $plans = [
            ['reservation' => 'past-01', 'parts' => [1.0], 'method' => PaymentMethod::Card],
            ['reservation' => 'past-02', 'parts' => [1.0], 'method' => PaymentMethod::Cash],
            ['reservation' => 'past-03', 'parts' => [1.0], 'method' => PaymentMethod::BankTransfer],
            ['reservation' => 'past-04', 'parts' => [0.5, 0.5], 'method' => PaymentMethod::Card],
            ['reservation' => 'current-01', 'parts' => [0.4], 'method' => PaymentMethod::Card],
            ['reservation' => 'current-02', 'parts' => [], 'method' => PaymentMethod::Cash],
            ['reservation' => 'departure-today', 'parts' => [1.0], 'method' => PaymentMethod::Cash],
            ['reservation' => 'arrival-today-01', 'parts' => [0.5], 'method' => PaymentMethod::BankTransfer],
            ['reservation' => 'arrival-today-02', 'parts' => [1.0], 'method' => PaymentMethod::Card],
            ['reservation' => 'upcoming-01', 'parts' => [0.35], 'method' => PaymentMethod::BankTransfer],
            ['reservation' => 'upcoming-02', 'parts' => [0.25], 'method' => PaymentMethod::Other],
            ['reservation' => 'upcoming-03', 'parts' => [], 'method' => PaymentMethod::Card],
            ['reservation' => 'upcoming-04', 'parts' => [0.6], 'method' => PaymentMethod::Card],
            ['reservation' => 'upcoming-05', 'parts' => [1.0], 'method' => PaymentMethod::Cash],
            ['reservation' => 'cancelled-01', 'parts' => [1.0], 'method' => PaymentMethod::Card],
            ['reservation' => 'pending-02', 'parts' => [], 'method' => PaymentMethod::Other],
            ['reservation' => 'past-05', 'parts' => [1.0], 'method' => PaymentMethod::BankTransfer],
        ];

        foreach ($plans as $planIndex => $plan) {
            $reservation = $reservations[$plan['reservation']];

            foreach ($plan['parts'] as $partIndex => $part) {
                $reference = sprintf('GV-DEMO-%02d-%02d', $planIndex + 1, $partIndex + 1);
                $attributes = [
                    'reservation_id' => $reservation->id,
                    'amount' => round((float) $reservation->total_amount * $part, 2),
                    'payment_method' => $plan['method'],
                    'payment_date' => CarbonImmutable::parse((string) $reservation->check_in_date)->toDateString(),
                    'status' => PaymentStatus::Paid,
                    'reference_number' => $reference,
                    'notes' => 'Demo seed payment.',
                ];

                $payment = Payment::query()->where('reference_number', $reference)->first();

                if ($payment) {
                    $payment->update($attributes);
                } else {
                    Payment::createWithGeneratedNumber($attributes);
                }
            }
        }
    }

    /**
     * @param  array<int, Room>  $rooms
     */
    private function syncRoomStatuses(array $rooms): void
    {
        foreach ($rooms as $roomNumber => $room) {
            $status = match ((string) $roomNumber) {
                '101', '102', '105' => RoomStatus::Occupied,
                '201', '202' => RoomStatus::Reserved,
                '103' => RoomStatus::Cleaning,
                '205' => RoomStatus::Maintenance,
                default => RoomStatus::Available,
            };

            $room->update(['status' => $status]);
        }
    }
}
