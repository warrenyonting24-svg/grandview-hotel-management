<?php

namespace Database\Seeders;

use App\GuestIdType;
use App\Models\AuditLog;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomType as RoomTypeModel;
use App\Models\User;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use App\UserRole;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Spatie\Permission\Models\Role;

class DemoDataSeeder extends Seeder
{
    public const DEMO_PASSWORD = 'GrandviewDemo!2026';

    public function run(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('DemoDataSeeder cannot be run in production.');
        }

        $this->removeLegacyDemoRecords();

        $users = $this->seedUsers();
        $roomTypes = $this->seedRoomTypes();
        $rooms = $this->seedRooms($roomTypes);
        $guests = $this->seedGuests();

        $reservations = $this->seedReservations($users, $rooms, $guests);
        $payments = $this->seedPayments($reservations);
        $this->seedPaymentVerifications($payments, $reservations, $users);
        $this->seedAuditLogs($users, $reservations, $payments);
    }

    /**
     * Resolve the demo password from environment with a local-only fallback.
     */
    private function resolveDemoPassword(): string
    {
        $configured = env('DEMO_USER_PASSWORD');

        return is_string($configured) && $configured !== '' ? $configured : self::DEMO_PASSWORD;
    }

    /**
     * Remove existing operational demo data and stale test accounts.
     */
    private function removeLegacyDemoRecords(): void
    {
        AuditLog::query()->delete();
        PaymentVerification::query()->delete();
        Payment::query()->delete();
        Reservation::query()->delete();
        Guest::query()->delete();

        User::query()
            ->where(function ($query): void {
                $query->where('email', 'like', '%@gmail.com')
                    ->orWhere('email', 'like', 'qa.customer%')
                    ->orWhere('email', 'reservations@grandview.test')
                    ->orWhere('email', 'attempt@grandview.test');
            })
            ->delete();

        if (DB::getDriverName() === 'mysql') {
            foreach (['audit_logs', 'payment_verifications', 'payments', 'reservations', 'guests'] as $table) {
                try {
                    DB::statement("ALTER TABLE {$table} AUTO_INCREMENT = 1");
                } catch (\Throwable) {
                    // Ignore if statements fail in restricted environments
                }
            }
        }
    }

    /**
     * @return array<string, User>
     */
    private function seedUsers(): array
    {
        $password = $this->resolveDemoPassword();

        $definitions = [
            // Primary 3-role demo accounts on @example.test
            ['key' => 'administrator', 'name' => 'Grandview Administrator', 'email' => 'admin@example.test', 'role' => UserRole::Administrator],
            ['key' => 'reservation_staff', 'name' => 'Gabriel Ramos', 'email' => 'staff@example.test', 'role' => UserRole::ReservationStaff],
            ['key' => 'customer_1', 'name' => 'Julian Mercer', 'email' => 'guest@example.test', 'role' => UserRole::Customer],

            // Secondary demo accounts on @grandview.test
            ['key' => 'admin', 'name' => 'Grandview Admin', 'email' => 'admin@grandview.test', 'role' => UserRole::Administrator],
            ['key' => 'staff_secondary', 'name' => 'Victoria Sterling', 'email' => 'staff@grandview.test', 'role' => UserRole::ReservationStaff],
            ['key' => 'customer_2', 'name' => 'Julian Mercer (Guest)', 'email' => 'customer@grandview.test', 'role' => UserRole::Customer],

            // Additional customer profiles
            ['key' => 'customer_3', 'name' => 'Sofia Ramirez', 'email' => 'sofia.ramirez@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_4', 'name' => 'Daniel Cruz', 'email' => 'daniel.cruz@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_5', 'name' => 'Amelia Tan', 'email' => 'amelia.tan@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_6', 'name' => 'Lucas Bennett', 'email' => 'lucas.bennett@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_7', 'name' => 'Maya Villanueva', 'email' => 'maya.villanueva@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'customer_8', 'name' => 'Ethan Mendoza', 'email' => 'ethan.mendoza@grandview.test', 'role' => UserRole::Customer],
        ];

        $users = [];

        foreach ($definitions as $definition) {
            $user = User::query()->firstOrNew(['email' => $definition['email']]);
            $user->name = $definition['name'];
            $user->role = $definition['role'];
            $user->is_active = true;

            if (! $user->exists || empty($user->password)) {
                $user->password = Hash::make($password);
            }

            if (! $user->email_verified_at) {
                $user->email_verified_at = now();
            }

            $user->save();

            $spatieRoleName = $definition['role']->value;
            if (Role::query()->where('name', $spatieRoleName)->where('guard_name', 'web')->exists()) {
                $user->syncRoles([$spatieRoleName]);
            }

            $users[$definition['key']] = $user;
        }

        return $users;
    }

    /**
     * @return array<string, RoomTypeModel>
     */
    private function seedRoomTypes(): array
    {
        $definitions = [
            ['slug' => 'single', 'name' => 'Single Room', 'short_description' => 'Cozy single room for solo travelers.', 'bed_configuration' => '1 Single Bed', 'size_sqm' => 22, 'sort_order' => 1, 'description' => 'Cozy single room with practical workspace and city outlook.'],
            ['slug' => 'twin', 'name' => 'Twin Room', 'short_description' => 'Bright twin room with two single beds.', 'bed_configuration' => '2 Twin Beds', 'size_sqm' => 28, 'sort_order' => 2, 'description' => 'Bright twin room with two comfortable single beds for shared stays.'],
            ['slug' => 'double', 'name' => 'Double Room', 'short_description' => 'Welcoming double room with queen bed.', 'bed_configuration' => '1 Queen Bed', 'size_sqm' => 30, 'sort_order' => 3, 'description' => 'Welcoming double room for city breaks and business travel.'],
            ['slug' => 'deluxe', 'name' => 'Deluxe Room', 'short_description' => 'Generous deluxe room with king bed.', 'bed_configuration' => '1 King Bed', 'size_sqm' => 38, 'sort_order' => 4, 'description' => 'Generous deluxe room with refined sleeping area and seating nook.'],
            ['slug' => 'suite', 'name' => 'Executive Suite', 'short_description' => 'Expansive luxury suite with living area.', 'bed_configuration' => '1 King Bed + Sofa', 'size_sqm' => 58, 'sort_order' => 5, 'description' => 'Expansive luxury suite with separate living and sleeping quarters.'],
        ];

        $roomTypes = [];

        foreach ($definitions as $definition) {
            $roomTypes[$definition['slug']] = RoomTypeModel::query()->updateOrCreate(
                ['slug' => $definition['slug']],
                [
                    'name' => $definition['name'],
                    'short_description' => $definition['short_description'],
                    'description' => $definition['description'],
                    'bed_configuration' => $definition['bed_configuration'],
                    'size_sqm' => $definition['size_sqm'],
                    'is_active' => true,
                    'sort_order' => $definition['sort_order'],
                ],
            );
        }

        return $roomTypes;
    }

    /**
     * @param  array<string, RoomTypeModel>  $roomTypes
     * @return array<int, Room>
     */
    private function seedRooms(array $roomTypes): array
    {
        $definitions = [
            // Floor 1
            ['number' => '101', 'type' => RoomType::Single, 'floor' => 1, 'capacity' => 1, 'rate' => 2800, 'status' => RoomStatus::Available, 'description' => 'A quiet single room with a comfortable bed and practical workspace.', 'image_path' => 'rooms/room-101.jpg'],
            ['number' => '102', 'type' => RoomType::Twin, 'floor' => 1, 'capacity' => 2, 'rate' => 3200, 'status' => RoomStatus::Available, 'description' => 'A bright twin room with two comfortable beds for shared stays.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '103', 'type' => RoomType::Double, 'floor' => 1, 'capacity' => 2, 'rate' => 3600, 'status' => RoomStatus::Available, 'description' => 'A welcoming double room for short city stays and weekend visits.', 'image_path' => 'rooms/room-103.jpg'],
            ['number' => '104', 'type' => RoomType::Double, 'floor' => 1, 'capacity' => 2, 'rate' => 3900, 'status' => RoomStatus::Available, 'description' => 'A comfortable double room with a calm Grandview interior.', 'image_path' => 'rooms/room-104.jpg'],
            ['number' => '105', 'type' => RoomType::Deluxe, 'floor' => 1, 'capacity' => 3, 'rate' => 4800, 'status' => RoomStatus::Available, 'description' => 'A generous deluxe room suited to families and longer stays.', 'image_path' => 'rooms/room-105.jpg'],

            // Floor 2
            ['number' => '201', 'type' => RoomType::Deluxe, 'floor' => 2, 'capacity' => 2, 'rate' => 5200, 'status' => RoomStatus::Available, 'description' => 'A spacious deluxe room with a refined sleeping area and seating nook.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '202', 'type' => RoomType::Deluxe, 'floor' => 2, 'capacity' => 3, 'rate' => 5600, 'status' => RoomStatus::Available, 'description' => 'A larger deluxe room with extra space for business or leisure travel.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '203', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 4, 'rate' => 7800, 'status' => RoomStatus::Available, 'description' => 'A family suite with separate living and sleeping areas.', 'image_path' => 'rooms/room-203.jpg'],
            ['number' => '204', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 3, 'rate' => 6800, 'status' => RoomStatus::Available, 'description' => 'A junior suite with a generous sitting area and quiet outlook.', 'image_path' => 'rooms/room-204.jpg'],
            ['number' => '205', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 4, 'rate' => 10500, 'status' => RoomStatus::Maintenance, 'description' => 'The Grand Suite, temporarily held for scheduled maintenance.', 'image_path' => 'rooms/room-205.jpg'],

            // Floor 3
            ['number' => '301', 'type' => RoomType::Deluxe, 'floor' => 3, 'capacity' => 2, 'rate' => 5400, 'status' => RoomStatus::Available, 'description' => 'A spacious deluxe room on the third floor with city views.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '302', 'type' => RoomType::Deluxe, 'floor' => 3, 'capacity' => 3, 'rate' => 5800, 'status' => RoomStatus::Available, 'description' => 'A deluxe family room offering comfort and generous natural light.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '303', 'type' => RoomType::Twin, 'floor' => 3, 'capacity' => 2, 'rate' => 3400, 'status' => RoomStatus::Available, 'description' => 'A quiet twin room with two plush single beds.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '304', 'type' => RoomType::Double, 'floor' => 3, 'capacity' => 2, 'rate' => 4000, 'status' => RoomStatus::Available, 'description' => 'A refined double room designed for business or leisure.', 'image_path' => 'rooms/room-104.jpg'],
            ['number' => '305', 'type' => RoomType::Suite, 'floor' => 3, 'capacity' => 4, 'rate' => 8200, 'status' => RoomStatus::Available, 'description' => 'A premium executive suite with dedicated lounge area.', 'image_path' => 'rooms/room-203.jpg'],

            // Floor 4
            ['number' => '401', 'type' => RoomType::Deluxe, 'floor' => 4, 'capacity' => 2, 'rate' => 5600, 'status' => RoomStatus::Available, 'description' => 'A comfortable deluxe room on Floor 4.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '402', 'type' => RoomType::Twin, 'floor' => 4, 'capacity' => 2, 'rate' => 3500, 'status' => RoomStatus::Available, 'description' => 'A quiet twin room with modern amenities.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '403', 'type' => RoomType::Double, 'floor' => 4, 'capacity' => 2, 'rate' => 4200, 'status' => RoomStatus::Available, 'description' => 'An inviting double room with sleek finishings.', 'image_path' => 'rooms/room-104.jpg'],
            ['number' => '404', 'type' => RoomType::Deluxe, 'floor' => 4, 'capacity' => 3, 'rate' => 6000, 'status' => RoomStatus::Available, 'description' => 'An expansive deluxe room ideal for longer stays.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '405', 'type' => RoomType::Suite, 'floor' => 4, 'capacity' => 4, 'rate' => 8500, 'status' => RoomStatus::Available, 'description' => 'A stylish corner suite with separate living room.', 'image_path' => 'rooms/room-204.jpg'],

            // Floor 5
            ['number' => '501', 'type' => RoomType::Single, 'floor' => 5, 'capacity' => 1, 'rate' => 3200, 'status' => RoomStatus::Available, 'description' => 'An elevated quiet single room with high-speed workspace.', 'image_path' => 'rooms/room-101.jpg'],
            ['number' => '502', 'type' => RoomType::Twin, 'floor' => 5, 'capacity' => 2, 'rate' => 3600, 'status' => RoomStatus::Available, 'description' => 'A bright twin room on the fifth floor.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '503', 'type' => RoomType::Double, 'floor' => 5, 'capacity' => 2, 'rate' => 4400, 'status' => RoomStatus::Available, 'description' => 'A spacious double room featuring skyline outlooks.', 'image_path' => 'rooms/room-103.jpg'],
            ['number' => '504', 'type' => RoomType::Deluxe, 'floor' => 5, 'capacity' => 3, 'rate' => 6200, 'status' => RoomStatus::Available, 'description' => 'A premier deluxe room with enhanced amenities.', 'image_path' => 'rooms/room-105.jpg'],
            ['number' => '505', 'type' => RoomType::Suite, 'floor' => 5, 'capacity' => 4, 'rate' => 8800, 'status' => RoomStatus::Available, 'description' => 'A generous luxury suite with panoramic city views.', 'image_path' => 'rooms/room-203.jpg'],

            // Floor 6
            ['number' => '601', 'type' => RoomType::Double, 'floor' => 6, 'capacity' => 2, 'rate' => 4600, 'status' => RoomStatus::Available, 'description' => 'A serene double room overlooking the gardens.', 'image_path' => 'rooms/room-104.jpg'],
            ['number' => '602', 'type' => RoomType::Twin, 'floor' => 6, 'capacity' => 2, 'rate' => 3800, 'status' => RoomStatus::Available, 'description' => 'A modern twin room tailored for paired travelers.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '603', 'type' => RoomType::Deluxe, 'floor' => 6, 'capacity' => 2, 'rate' => 6400, 'status' => RoomStatus::Available, 'description' => 'A deluxe king room with marble-finished bathroom.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '604', 'type' => RoomType::Deluxe, 'floor' => 6, 'capacity' => 3, 'rate' => 6600, 'status' => RoomStatus::Available, 'description' => 'An expansive deluxe room with reading corner.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '605', 'type' => RoomType::Suite, 'floor' => 6, 'capacity' => 4, 'rate' => 9200, 'status' => RoomStatus::Available, 'description' => 'A high-floor hospitality suite with entertainment space.', 'image_path' => 'rooms/room-204.jpg'],

            // Floor 7
            ['number' => '701', 'type' => RoomType::Double, 'floor' => 7, 'capacity' => 2, 'rate' => 4800, 'status' => RoomStatus::Available, 'description' => 'An executive double room on our premier tier.', 'image_path' => 'rooms/room-103.jpg'],
            ['number' => '702', 'type' => RoomType::Deluxe, 'floor' => 7, 'capacity' => 2, 'rate' => 6800, 'status' => RoomStatus::Available, 'description' => 'A high-floor deluxe sanctuary with skyline vistas.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '703', 'type' => RoomType::Deluxe, 'floor' => 7, 'capacity' => 3, 'rate' => 7000, 'status' => RoomStatus::Available, 'description' => 'A spacious deluxe room with personalized amenities.', 'image_path' => 'rooms/room-105.jpg'],
            ['number' => '704', 'type' => RoomType::Suite, 'floor' => 7, 'capacity' => 3, 'rate' => 9600, 'status' => RoomStatus::Available, 'description' => 'An executive club suite with bespoke styling.', 'image_path' => 'rooms/room-203.jpg'],
            ['number' => '705', 'type' => RoomType::Suite, 'floor' => 7, 'capacity' => 4, 'rate' => 10200, 'status' => RoomStatus::Available, 'description' => 'A premier family suite on Floor 7.', 'image_path' => 'rooms/room-205.jpg'],

            // Floor 8
            ['number' => '801', 'type' => RoomType::Deluxe, 'floor' => 8, 'capacity' => 2, 'rate' => 7200, 'status' => RoomStatus::Available, 'description' => 'A luxury deluxe room with high-floor vistas.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '802', 'type' => RoomType::Deluxe, 'floor' => 8, 'capacity' => 3, 'rate' => 7500, 'status' => RoomStatus::Available, 'description' => 'A deluxe suite-tier room with panoramic outlook.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '803', 'type' => RoomType::Suite, 'floor' => 8, 'capacity' => 3, 'rate' => 10500, 'status' => RoomStatus::Available, 'description' => 'A grand view suite with wrap-around windows.', 'image_path' => 'rooms/room-203.jpg'],
            ['number' => '804', 'type' => RoomType::Suite, 'floor' => 8, 'capacity' => 4, 'rate' => 11000, 'status' => RoomStatus::Available, 'description' => 'A premier luxury suite with private dining area.', 'image_path' => 'rooms/room-204.jpg'],
            ['number' => '805', 'type' => RoomType::Suite, 'floor' => 8, 'capacity' => 4, 'rate' => 11500, 'status' => RoomStatus::Available, 'description' => 'The Ambassador Suite with tailored luxury appointments.', 'image_path' => 'rooms/room-205.jpg'],

            // Floor 9
            ['number' => '901', 'type' => RoomType::Deluxe, 'floor' => 9, 'capacity' => 2, 'rate' => 7800, 'status' => RoomStatus::Available, 'description' => 'A penthouse-tier deluxe room on the top floor.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '902', 'type' => RoomType::Deluxe, 'floor' => 9, 'capacity' => 3, 'rate' => 8200, 'status' => RoomStatus::Available, 'description' => 'A penthouse deluxe room with private balcony access.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '903', 'type' => RoomType::Suite, 'floor' => 9, 'capacity' => 4, 'rate' => 12000, 'status' => RoomStatus::Available, 'description' => 'A top-floor panorama suite with expansive parlor.', 'image_path' => 'rooms/room-203.jpg'],
            ['number' => '904', 'type' => RoomType::Suite, 'floor' => 9, 'capacity' => 4, 'rate' => 13500, 'status' => RoomStatus::Available, 'description' => 'The Royal Suite featuring master bedroom and executive study.', 'image_path' => 'rooms/room-204.jpg'],
            ['number' => '905', 'type' => RoomType::Suite, 'floor' => 9, 'capacity' => 4, 'rate' => 15000, 'status' => RoomStatus::Available, 'description' => 'The Grand Penthouse Presidential Suite, the pinnacle of Grandview luxury.', 'image_path' => 'rooms/room-205.jpg'],
        ];

        $rooms = [];

        $canonicalNumbers = array_column($definitions, 'number');
        Room::query()->whereNotIn('room_number', $canonicalNumbers)->delete();

        foreach ($definitions as $definition) {
            $roomTypeSlug = $definition['type']->value;
            $rooms[(int) $definition['number']] = Room::query()->updateOrCreate(
                ['room_number' => $definition['number']],
                [
                    'room_type' => $definition['type'],
                    'room_type_id' => $roomTypes[$roomTypeSlug]->id ?? null,
                    'floor' => $definition['floor'],
                    'capacity' => $definition['capacity'],
                    'price_per_night' => $definition['rate'],
                    'status' => $definition['status'],
                    'description' => $definition['description'],
                    'image_path' => $definition['image_path'],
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
            ['sofia', 'Sofia', 'Ramirez', 'sofia.ramirez@grandview.test', 'Makati', 'Philippines'],
            ['atwo', 'Julian', 'Mercer', 'customer@grandview.test', 'Manila', 'Philippines'],
            ['daniel', 'Daniel', 'Cruz', 'daniel.cruz@grandview.test', 'Quezon City', 'Philippines'],
            ['amelia', 'Amelia', 'Tan', 'amelia.tan@grandview.test', 'Pasig', 'Philippines'],
            ['lucas', 'Lucas', 'Bennett', 'lucas.bennett@grandview.test', 'Washington', 'United States'],
            ['maya', 'Maya', 'Villanueva', 'maya.villanueva@grandview.test', 'Cebu City', 'Philippines'],
            ['ethan', 'Ethan', 'Mendoza', 'ethan.mendoza@grandview.test', 'Taguig', 'Philippines'],
            ['olivia', 'Olivia', 'Santos', 'olivia.santos@grandview.test', 'Manila', 'Philippines'],
            ['noah', 'Noah', 'Reyes', 'noah.reyes@grandview.test', 'Mandaluyong', 'Philippines'],
            ['isabella', 'Isabella', 'Garcia', 'isabella.garcia@grandview.test', 'Pasay', 'Philippines'],
            ['james', 'James', 'Carter', 'james.carter@grandview.test', 'London', 'United Kingdom'],
            ['emma', 'Emma', 'Wilson', 'emma.wilson@grandview.test', 'Sydney', 'Australia'],
            ['liam', 'Liam', 'Anderson', 'liam.anderson@grandview.test', 'San Francisco', 'United States'],
            ['chloe', 'Chloe', 'Martin', 'chloe.martin@grandview.test', 'Paris', 'France'],
            ['benjamin', 'Benjamin', 'Lee', 'benjamin.lee@grandview.test', 'Cebu City', 'Philippines'],
            ['grace', 'Grace', 'Thompson', 'grace.thompson@grandview.test', 'Davao City', 'Philippines'],
        ];

        $guests = [];

        foreach ($people as $index => [$key, $first, $last, $email, $city, $country]) {
            $guests[$key] = Guest::query()->updateOrCreate(
                ['email' => $email],
                [
                    'first_name' => $first,
                    'last_name' => $last,
                    'phone' => sprintf('+63 917 555 %04d', 101 + $index),
                    'address' => sprintf('%d Grandview Avenue', 10 + $index),
                    'city' => $city,
                    'country' => $country,
                    'id_type' => $index % 2 === 0 ? GuestIdType::NationalId : GuestIdType::Passport,
                    'id_number' => sprintf('DEMO-GV-%04d', 1001 + $index),
                    'date_of_birth' => CarbonImmutable::today()->subYears(25 + $index)->subDays($index * 11)->toDateString(),
                    'notes' => $index === 4 ? 'Frequent business traveler, prefers non-smoking high floor.' : null,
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
        $confirmerId = $users['reservation_staff']->id ?? $users['administrator']->id ?? null;

        $definitions = [
            // 5 Completed past stays
            ['key' => 'past-01', 'guest' => 'sofia', 'customer' => 'customer_3', 'room' => '101', 'start' => -20, 'nights' => 2, 'status' => ReservationStatus::Completed, 'adults' => 1, 'children' => 0],
            ['key' => 'past-02', 'guest' => 'daniel', 'customer' => 'customer_4', 'room' => '102', 'start' => -15, 'nights' => 3, 'status' => ReservationStatus::Completed, 'adults' => 1, 'children' => 0],
            ['key' => 'past-03', 'guest' => 'amelia', 'customer' => 'customer_5', 'room' => '103', 'start' => -10, 'nights' => 2, 'status' => ReservationStatus::Completed, 'adults' => 2, 'children' => 0],
            ['key' => 'past-04', 'guest' => 'lucas', 'customer' => 'customer_6', 'room' => '104', 'start' => -7, 'nights' => 3, 'status' => ReservationStatus::Completed, 'adults' => 1, 'children' => 0],
            ['key' => 'past-05', 'guest' => 'grace', 'customer' => 'customer_4', 'room' => '105', 'start' => -30, 'nights' => 2, 'status' => ReservationStatus::Completed, 'adults' => 2, 'children' => 0],

            // 3 Active confirmed stays
            ['key' => 'current-01', 'guest' => 'atwo', 'customer' => 'customer_1', 'room' => '101', 'start' => -1, 'nights' => 3, 'status' => ReservationStatus::Confirmed, 'adults' => 1, 'children' => 0],
            ['key' => 'current-02', 'guest' => 'sofia', 'customer' => 'customer_2', 'room' => '102', 'start' => -2, 'nights' => 4, 'status' => ReservationStatus::Confirmed, 'adults' => 1, 'children' => 0],
            ['key' => 'departure-today', 'guest' => 'maya', 'customer' => 'customer_7', 'room' => '105', 'start' => -2, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 1],

            // 2 Arriving today (Confirmed)
            ['key' => 'arrival-today-01', 'guest' => 'ethan', 'customer' => 'customer_8', 'room' => '103', 'start' => 0, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 1, 'children' => 0],
            ['key' => 'arrival-today-02', 'guest' => 'olivia', 'customer' => null, 'room' => '104', 'start' => 0, 'nights' => 3, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],

            // 4 Upcoming confirmed future stays
            ['key' => 'upcoming-01', 'guest' => 'noah', 'customer' => null, 'room' => '201', 'start' => 3, 'nights' => 3, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-03', 'guest' => 'james', 'customer' => null, 'room' => '203', 'start' => 12, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-04', 'guest' => 'emma', 'customer' => 'customer_2', 'room' => '204', 'start' => 18, 'nights' => 5, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-05', 'guest' => 'liam', 'customer' => null, 'room' => '203', 'start' => 22, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],

            // 2 Pending reservations awaiting verification / deposit
            ['key' => 'upcoming-02', 'guest' => 'atwo', 'customer' => 'customer_1', 'room' => '202', 'start' => 7, 'nights' => 4, 'status' => ReservationStatus::Pending, 'adults' => 1, 'children' => 1],
            ['key' => 'pending-02', 'guest' => 'benjamin', 'customer' => 'customer_3', 'room' => '204', 'start' => 28, 'nights' => 2, 'status' => ReservationStatus::Pending, 'adults' => 1, 'children' => 0],

            // 1 Cancelled
            ['key' => 'cancelled-01', 'guest' => 'chloe', 'customer' => 'customer_5', 'room' => '201', 'start' => 10, 'nights' => 2, 'status' => ReservationStatus::Cancelled, 'adults' => 1, 'children' => 0],
        ];

        $reservations = [];

        foreach ($definitions as $definition) {
            $checkIn = $today->addDays($definition['start']);
            $checkOut = $checkIn->addDays($definition['nights']);
            $room = $rooms[(int) $definition['room']];
            $customer = $definition['customer'] ? ($users[$definition['customer']] ?? null) : null;
            $status = $definition['status'];

            $attributes = [
                'guest_id' => $guests[$definition['guest']]->id,
                'customer_id' => $customer?->id,
                'room_id' => $room->id,
                'check_in_date' => $checkIn->toDateString(),
                'check_out_date' => $checkOut->toDateString(),
                'adults' => $definition['adults'],
                'children' => $definition['children'],
                'status' => $status,
                'price_per_night' => $room->price_per_night,
                'number_of_nights' => $definition['nights'],
                'total_amount' => (float) $room->price_per_night * $definition['nights'],
                'special_requests' => null,
                'notes' => 'Demo seed: '.$definition['key'],
                'confirmed_at' => in_array($status, [ReservationStatus::Confirmed, ReservationStatus::Completed], true) ? $checkIn->subDay() : null,
                'confirmed_by_user_id' => in_array($status, [ReservationStatus::Confirmed, ReservationStatus::Completed], true) ? $confirmerId : null,
                'cancelled_at' => $status === ReservationStatus::Cancelled ? $today->subDay() : null,
                'cancelled_by_user_id' => $status === ReservationStatus::Cancelled ? $confirmerId : null,
                'cancellation_reason' => $status === ReservationStatus::Cancelled ? 'Guest changed travel schedule.' : null,
                'hold_expires_at' => $status === ReservationStatus::Pending ? now()->addHours(24) : null,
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
     * @return array<string, Payment>
     */
    private function seedPayments(array $reservations): array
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
            ['reservation' => 'upcoming-02', 'parts' => [0.25], 'method' => PaymentMethod::GCash],
            ['reservation' => 'upcoming-03', 'parts' => [], 'method' => PaymentMethod::Card],
            ['reservation' => 'upcoming-04', 'parts' => [0.6], 'method' => PaymentMethod::Card],
            ['reservation' => 'upcoming-05', 'parts' => [1.0], 'method' => PaymentMethod::Cash],
            ['reservation' => 'cancelled-01', 'parts' => [1.0], 'method' => PaymentMethod::Card],
            ['reservation' => 'pending-02', 'parts' => [], 'method' => PaymentMethod::Other],
            ['reservation' => 'past-05', 'parts' => [1.0], 'method' => PaymentMethod::BankTransfer],
        ];

        $payments = [];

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
                    $payment = Payment::createWithGeneratedNumber($attributes);
                }

                $payments[$reference] = $payment;
            }
        }

        return $payments;
    }

    /**
     * @param  array<string, Payment>  $payments
     * @param  array<string, Reservation>  $reservations
     * @param  array<string, User>  $users
     */
    private function seedPaymentVerifications(array $payments, array $reservations, array $users): void
    {
        $verifier = $users['administrator'] ?? $users['reservation_staff'] ?? null;

        $configs = [
            ['ref' => 'GV-DEMO-03-01', 'res' => 'past-03', 'status' => 'verified', 'reason' => null, 'notes' => 'Bank transfer verified with transaction slip.'],
            ['ref' => 'GV-DEMO-08-01', 'res' => 'arrival-today-01', 'status' => 'verified', 'reason' => null, 'notes' => 'Advance 50% deposit confirmed via BDO Online.'],
            ['ref' => 'GV-DEMO-10-01', 'res' => 'upcoming-01', 'status' => 'verified', 'reason' => null, 'notes' => 'Reservation deposit verified.'],
            ['ref' => 'GV-DEMO-11-01', 'res' => 'upcoming-02', 'status' => 'pending', 'reason' => null, 'notes' => 'Awaiting GCash confirmation.'],
            ['ref' => 'GV-DEMO-17-01', 'res' => 'past-05', 'status' => 'verified', 'reason' => null, 'notes' => 'Settlement verified for completed stay.'],
        ];

        foreach ($configs as $cfg) {
            $payment = $payments[$cfg['ref']] ?? null;
            $reservation = $reservations[$cfg['res']] ?? null;

            if ($payment && $reservation) {
                PaymentVerification::create([
                    'payment_id' => $payment->id,
                    'reservation_id' => $reservation->id,
                    'status' => $cfg['status'],
                    'verified_by_user_id' => $cfg['status'] === 'verified' ? $verifier?->id : null,
                    'verified_at' => $cfg['status'] === 'verified' ? now()->subHours(2) : null,
                    'rejection_reason' => $cfg['reason'],
                    'notes' => $cfg['notes'],
                ]);
            }
        }
    }

    /**
     * @param  array<string, User>  $users
     * @param  array<string, Reservation>  $reservations
     * @param  array<string, Payment>  $payments
     */
    private function seedAuditLogs(array $users, array $reservations, array $payments): void
    {
        $admin = $users['administrator'] ?? null;
        $staff = $users['reservation_staff'] ?? null;

        $entries = [
            [
                'user_id' => $staff?->id,
                'action' => 'reservations.confirm',
                'auditable_type' => Reservation::class,
                'auditable_id' => $reservations['arrival-today-01']->id ?? null,
                'description' => 'Confirmed reservation '.($reservations['arrival-today-01']->reservation_number ?? ''),
            ],
            [
                'user_id' => $admin?->id,
                'action' => 'payment.verified',
                'auditable_type' => Payment::class,
                'auditable_id' => $payments['GV-DEMO-08-01']->id ?? null,
                'description' => 'Verified deposit payment '.($payments['GV-DEMO-08-01']->payment_number ?? ''),
            ],
        ];

        foreach ($entries as $entry) {
            AuditLog::create([
                'user_id' => $entry['user_id'],
                'action' => $entry['action'],
                'auditable_type' => $entry['auditable_type'],
                'auditable_id' => $entry['auditable_id'],
                'description' => $entry['description'],
                'ip_address' => '127.0.0.1',
                'user_agent' => 'DemoDataSeeder',
            ]);
        }
    }
}
