<?php

namespace Database\Seeders;

use App\FolioChargeCategory;
use App\FolioChargeStatus;
use App\GuestIdType;
use App\Models\AuditLog;
use App\Models\FolioCharge;
use App\Models\Guest;
use App\Models\GuestMerge;
use App\Models\NightAudit;
use App\Models\Payment;
use App\Models\PaymentVerification;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\RoomMove;
use App\Models\User;
use App\NightAuditStatus;
use App\PaymentMethod;
use App\PaymentStatus;
use App\ReservationStatus;
use App\RoomStatus;
use App\RoomType;
use App\UserRole;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

class DemoDataSeeder extends Seeder
{
    public const DEMO_PASSWORD = 'GrandviewDemo!2026';

    public function run(): void
    {
        $this->removeLegacyDemoRecords();

        $users = $this->seedUsers();
        $rooms = $this->seedRooms();
        $guests = $this->seedGuests();

        $reservations = $this->seedReservations($users, $rooms, $guests);
        $payments = $this->seedPayments($reservations);
        $this->syncRoomStatuses($rooms);

        $this->seedIncidentalFolioCharges($reservations, $users);
        $this->seedPaymentVerifications($payments, $reservations, $users);
        $this->seedRoomMoves($reservations, $rooms, $users);
        $this->seedGuestMerges($guests, $users);
        $this->seedNightAudits($users);
        $this->seedAuditLogs($users, $reservations, $payments);
    }

    /**
     * Remove existing operational demo data and stale test accounts.
     */
    private function removeLegacyDemoRecords(): void
    {
        // 1. Audit logs
        AuditLog::query()->delete();

        // 2. Night audit runs
        NightAudit::query()->delete();

        // 3. Payment verifications
        PaymentVerification::query()->delete();

        // 4. Payments
        Payment::query()->delete();

        // 5. Folio charges
        FolioCharge::query()->delete();

        // 6. Room moves
        RoomMove::query()->delete();

        // 7. Guest merges
        GuestMerge::query()->delete();

        // 8. Reservations
        Reservation::query()->delete();

        // 9. Guests
        Guest::query()->delete();

        // 10. Remove test / temporary / personal email user accounts
        User::query()
            ->where(function ($query) {
                $query->where('email', 'like', '%@gmail.com')
                    ->orWhere('email', 'like', 'qa.customer%')
                    ->orWhere('email', 'reservations@grandview.test')
                    ->orWhere('email', 'attempt@grandview.test');
            })
            ->delete();

        // Reset auto-increment counters on MySQL if applicable
        if (DB::getDriverName() === 'mysql') {
            try {
                DB::statement('ALTER TABLE audit_logs AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE night_audit_runs AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE payment_verifications AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE payments AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE folio_charges AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE room_moves AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE guest_merges AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE reservations AUTO_INCREMENT = 1');
                DB::statement('ALTER TABLE guests AUTO_INCREMENT = 1');
            } catch (\Throwable) {
                // Ignore if statements fail in restricted environments
            }
        }
    }

    /**
     * @return array<string, User>
     */
    private function seedUsers(): array
    {
        $definitions = [
            // Primary 5 Demo Accounts on @example.test (as specified by prompt)
            ['key' => 'super_admin', 'name' => 'Grandview Administrator', 'email' => 'admin@example.test', 'role' => UserRole::SuperAdmin],
            ['key' => 'manager', 'name' => 'Victoria Sterling', 'email' => 'manager@example.test', 'role' => UserRole::Manager],
            ['key' => 'front_desk', 'name' => 'Gabriel Ramos', 'email' => 'frontdesk@example.test', 'role' => UserRole::FrontDesk],
            ['key' => 'housekeeping', 'name' => 'Elena Santos', 'email' => 'housekeeping@example.test', 'role' => UserRole::Housekeeping],
            ['key' => 'customer_1', 'name' => 'Julian Mercer', 'email' => 'guest@example.test', 'role' => UserRole::Customer],
            ['key' => 'finance', 'name' => 'Marcus Vance', 'email' => 'finance@example.test', 'role' => UserRole::Finance],

            // Departmental and portal demo accounts (preserving test compatibility)
            ['key' => 'admin', 'name' => 'Grandview Admin', 'email' => 'admin@grandview.test', 'role' => UserRole::Admin],
            ['key' => 'demo_super_admin', 'name' => 'Grandview Super Admin', 'email' => 'superadmin@grandview.test', 'role' => UserRole::SuperAdmin],
            ['key' => 'demo_manager', 'name' => 'Victoria Sterling (Manager)', 'email' => 'manager@grandview.test', 'role' => UserRole::Manager],
            ['key' => 'demo_front_desk', 'name' => 'Gabriel Ramos (Front Desk)', 'email' => 'frontdesk@grandview.test', 'role' => UserRole::FrontDesk],
            ['key' => 'demo_housekeeping', 'name' => 'Elena Santos (Housekeeping)', 'email' => 'housekeeping@grandview.test', 'role' => UserRole::Housekeeping],
            ['key' => 'demo_finance', 'name' => 'Marcus Vance (Finance)', 'email' => 'finance@grandview.test', 'role' => UserRole::Finance],
            ['key' => 'customer_2', 'name' => 'Julian Mercer (Guest)', 'email' => 'customer@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'demo_customer', 'name' => 'Julian Mercer (Guest)', 'email' => 'customer@grandview.test', 'role' => UserRole::Customer],
            ['key' => 'test_user', 'name' => 'Test User', 'email' => 'test@example.com', 'role' => UserRole::Customer],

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
                $user->password = Hash::make(self::DEMO_PASSWORD);
            }

            if (! $user->email_verified_at) {
                $user->email_verified_at = now();
            }

            $user->save();

            // Ensure Spatie role is assigned explicitly
            $spatieRoleName = $definition['role']->value;
            if (Role::query()->where('name', $spatieRoleName)->where('guard_name', 'web')->exists()) {
                $user->syncRoles([$spatieRoleName]);
            }

            $users[$definition['key']] = $user;
        }

        return $users;
    }

    /**
     * @return array<int, Room>
     */
    private function seedRooms(): array
    {
        $definitions = [
            // Floor 1
            ['number' => '101', 'type' => RoomType::Single, 'floor' => 1, 'capacity' => 1, 'rate' => 2800, 'status' => RoomStatus::Occupied, 'description' => 'A quiet single room with a comfortable bed and practical workspace.', 'image_path' => 'rooms/room-101.jpg'],
            ['number' => '102', 'type' => RoomType::Twin, 'floor' => 1, 'capacity' => 2, 'rate' => 3200, 'status' => RoomStatus::Occupied, 'description' => 'A bright twin room with two comfortable beds for shared stays.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '103', 'type' => RoomType::Double, 'floor' => 1, 'capacity' => 2, 'rate' => 3600, 'status' => RoomStatus::Cleaning, 'description' => 'A welcoming double room for short city stays and weekend visits.', 'image_path' => 'rooms/room-103.jpg'],
            ['number' => '104', 'type' => RoomType::Double, 'floor' => 1, 'capacity' => 2, 'rate' => 3900, 'status' => RoomStatus::Cleaning, 'description' => 'A comfortable double room with a calm Grandview interior.', 'image_path' => 'rooms/room-104.jpg'],
            ['number' => '105', 'type' => RoomType::Deluxe, 'floor' => 1, 'capacity' => 3, 'rate' => 4800, 'status' => RoomStatus::Occupied, 'description' => 'A generous deluxe room suited to families and longer stays.', 'image_path' => 'rooms/room-105.jpg'],

            // Floor 2
            ['number' => '201', 'type' => RoomType::Deluxe, 'floor' => 2, 'capacity' => 2, 'rate' => 5200, 'status' => RoomStatus::Reserved, 'description' => 'A spacious deluxe room with a refined sleeping area and seating nook.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '202', 'type' => RoomType::Deluxe, 'floor' => 2, 'capacity' => 3, 'rate' => 5600, 'status' => RoomStatus::Reserved, 'description' => 'A larger deluxe room with extra space for business or leisure travel.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '203', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 4, 'rate' => 7800, 'status' => RoomStatus::Available, 'description' => 'A family suite with separate living and sleeping areas.', 'image_path' => 'rooms/room-203.jpg'],
            ['number' => '204', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 3, 'rate' => 6800, 'status' => RoomStatus::Available, 'description' => 'A junior suite with a generous sitting area and quiet outlook.', 'image_path' => 'rooms/room-204.jpg'],
            ['number' => '205', 'type' => RoomType::Suite, 'floor' => 2, 'capacity' => 4, 'rate' => 10500, 'status' => RoomStatus::Maintenance, 'description' => 'The Grand Suite, temporarily held for scheduled maintenance.', 'image_path' => 'rooms/room-205.jpg'],

            // Floor 3
            ['number' => '301', 'type' => RoomType::Deluxe, 'floor' => 3, 'capacity' => 2, 'rate' => 5400, 'status' => RoomStatus::Available, 'description' => 'A spacious deluxe room on the third floor with city views.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '302', 'type' => RoomType::Deluxe, 'floor' => 3, 'capacity' => 3, 'rate' => 5800, 'status' => RoomStatus::Available, 'description' => 'A deluxe family room offering comfort and generous natural light.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '303', 'type' => RoomType::Twin, 'floor' => 3, 'capacity' => 2, 'rate' => 3400, 'status' => RoomStatus::Cleaning, 'description' => 'A quiet twin room with two plush single beds.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '304', 'type' => RoomType::Double, 'floor' => 3, 'capacity' => 2, 'rate' => 4000, 'status' => RoomStatus::Available, 'description' => 'A refined double room designed for business or leisure.', 'image_path' => 'rooms/room-104.jpg'],
            ['number' => '305', 'type' => RoomType::Suite, 'floor' => 3, 'capacity' => 4, 'rate' => 8200, 'status' => RoomStatus::Available, 'description' => 'A premium executive suite with dedicated lounge area.', 'image_path' => 'rooms/room-203.jpg'],

            // Floor 4
            ['number' => '401', 'type' => RoomType::Deluxe, 'floor' => 4, 'capacity' => 2, 'rate' => 5600, 'status' => RoomStatus::Available, 'description' => 'A comfortable deluxe room on Floor 4.', 'image_path' => 'rooms/room-201.jpg'],
            ['number' => '402', 'type' => RoomType::Twin, 'floor' => 4, 'capacity' => 2, 'rate' => 3500, 'status' => RoomStatus::Cleaning, 'description' => 'A quiet twin room with modern amenities.', 'image_path' => 'rooms/room-102.jpg'],
            ['number' => '403', 'type' => RoomType::Double, 'floor' => 4, 'capacity' => 2, 'rate' => 4200, 'status' => RoomStatus::Available, 'description' => 'An inviting double room with sleek finishings.', 'image_path' => 'rooms/room-104.jpg'],
            ['number' => '404', 'type' => RoomType::Deluxe, 'floor' => 4, 'capacity' => 3, 'rate' => 6000, 'status' => RoomStatus::Available, 'description' => 'An expansive deluxe room ideal for longer stays.', 'image_path' => 'rooms/room-202.jpg'],
            ['number' => '405', 'type' => RoomType::Suite, 'floor' => 4, 'capacity' => 4, 'rate' => 8500, 'status' => RoomStatus::Available, 'description' => 'A stylish corner suite with separate living room.', 'image_path' => 'rooms/room-204.jpg'],

            // Floor 5
            ['number' => '501', 'type' => RoomType::Single, 'floor' => 5, 'capacity' => 1, 'rate' => 3200, 'status' => RoomStatus::Available, 'description' => 'An elevated quiet single room with high-speed workspace.', 'image_path' => 'rooms/room-101.jpg'],
            ['number' => '502', 'type' => RoomType::Twin, 'floor' => 5, 'capacity' => 2, 'rate' => 3600, 'status' => RoomStatus::Cleaning, 'description' => 'A bright twin room on the fifth floor.', 'image_path' => 'rooms/room-102.jpg'],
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
            $rooms[(int) $definition['number']] = Room::query()->updateOrCreate(
                ['room_number' => $definition['number']],
                [
                    'room_type' => $definition['type'],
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
        $definitions = [
            // 5 Checked-out past stays
            ['key' => 'past-01', 'guest' => 'sofia', 'customer' => 'customer_3', 'room' => '101', 'start' => -20, 'nights' => 2, 'status' => ReservationStatus::CheckedOut, 'adults' => 1, 'children' => 0],
            ['key' => 'past-02', 'guest' => 'daniel', 'customer' => 'customer_4', 'room' => '102', 'start' => -15, 'nights' => 3, 'status' => ReservationStatus::CheckedOut, 'adults' => 1, 'children' => 0],
            ['key' => 'past-03', 'guest' => 'amelia', 'customer' => 'customer_5', 'room' => '103', 'start' => -10, 'nights' => 2, 'status' => ReservationStatus::CheckedOut, 'adults' => 2, 'children' => 0],
            ['key' => 'past-04', 'guest' => 'lucas', 'customer' => 'customer_6', 'room' => '104', 'start' => -7, 'nights' => 3, 'status' => ReservationStatus::CheckedOut, 'adults' => 1, 'children' => 0],
            ['key' => 'past-05', 'guest' => 'grace', 'customer' => 'customer_4', 'room' => '105', 'start' => -30, 'nights' => 2, 'status' => ReservationStatus::CheckedOut, 'adults' => 2, 'children' => 0],

            // 3 Currently in-house active stays (CheckedIn)
            ['key' => 'current-01', 'guest' => 'atwo', 'customer' => 'customer_1', 'room' => '101', 'start' => -1, 'nights' => 3, 'status' => ReservationStatus::CheckedIn, 'adults' => 1, 'children' => 0],
            ['key' => 'current-02', 'guest' => 'sofia', 'customer' => 'customer_2', 'room' => '102', 'start' => -2, 'nights' => 4, 'status' => ReservationStatus::CheckedIn, 'adults' => 1, 'children' => 0],
            ['key' => 'departure-today', 'guest' => 'maya', 'customer' => 'customer_7', 'room' => '105', 'start' => -2, 'nights' => 2, 'status' => ReservationStatus::CheckedIn, 'adults' => 2, 'children' => 1],

            // 2 Arriving today (Confirmed)
            ['key' => 'arrival-today-01', 'guest' => 'ethan', 'customer' => 'customer_8', 'room' => '103', 'start' => 0, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 1, 'children' => 0],
            ['key' => 'arrival-today-02', 'guest' => 'olivia', 'customer' => null, 'room' => '104', 'start' => 0, 'nights' => 3, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],

            // 4 Upcoming confirmed future stays
            ['key' => 'upcoming-01', 'guest' => 'noah', 'customer' => null, 'room' => '201', 'start' => 3, 'nights' => 3, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-03', 'guest' => 'james', 'customer' => null, 'room' => '203', 'start' => 12, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-04', 'guest' => 'emma', 'customer' => 'customer_2', 'room' => '204', 'start' => 18, 'nights' => 5, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],
            ['key' => 'upcoming-05', 'guest' => 'liam', 'customer' => null, 'room' => '203', 'start' => 22, 'nights' => 2, 'status' => ReservationStatus::Confirmed, 'adults' => 2, 'children' => 0],

            // 2 Pending verification / awaiting deposit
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
                'special_requests' => $definition['status'] === ReservationStatus::CheckedIn ? 'Guest currently in-house.' : null,
                'notes' => 'Demo seed: '.$definition['key'],
                'checked_in_at' => $definition['status'] === ReservationStatus::CheckedIn ? $checkIn->setTime(14, 30) : null,
                'checked_out_at' => $definition['status'] === ReservationStatus::CheckedOut ? $checkOut->setTime(11, 15) : null,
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
            ['reservation' => 'upcoming-02', 'parts' => [0.25], 'method' => PaymentMethod::Other],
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

    /**
     * Seed incidental folio charges for active and completed stays.
     *
     * @param  array<string, Reservation>  $reservations
     * @param  array<string, User>  $users
     */
    private function seedIncidentalFolioCharges(array $reservations, array $users): void
    {
        $staffUser = $users['manager'] ?? $users['front_desk'] ?? null;

        $incidentals = [
            [
                'reservation' => 'current-01',
                'category' => FolioChargeCategory::Restaurant,
                'description' => 'Grandview Bistro Dinner Service',
                'quantity' => 1,
                'unit_price' => 1850.00,
                'date' => Carbon::yesterday()->setTime(20, 0),
                'notes' => 'Table 4 room charge.',
            ],
            [
                'reservation' => 'current-01',
                'category' => FolioChargeCategory::Breakfast,
                'description' => 'Continental Breakfast Buffet',
                'quantity' => 1,
                'unit_price' => 650.00,
                'date' => Carbon::today()->setTime(8, 30),
                'notes' => 'Buffet package.',
            ],
            [
                'reservation' => 'current-02',
                'category' => FolioChargeCategory::Laundry,
                'description' => 'Express Laundry & Pressing Service',
                'quantity' => 2,
                'unit_price' => 210.00,
                'date' => Carbon::yesterday()->setTime(16, 0),
                'notes' => 'Two garments laundered.',
            ],
            [
                'reservation' => 'departure-today',
                'category' => FolioChargeCategory::Minibar,
                'description' => 'Executive Minibar Consumption',
                'quantity' => 1,
                'unit_price' => 380.00,
                'date' => Carbon::yesterday()->setTime(22, 15),
                'notes' => 'Beverage restock.',
            ],
            [
                'reservation' => 'departure-today',
                'category' => FolioChargeCategory::ExtraBed,
                'description' => 'Extra Rollaway Bed Service',
                'quantity' => 2,
                'unit_price' => 600.00,
                'date' => Carbon::today()->subDays(2)->setTime(15, 0),
                'notes' => 'Requested for child.',
            ],
            [
                'reservation' => 'past-01',
                'category' => FolioChargeCategory::Other,
                'description' => 'Airport Private Chauffeur Transfer',
                'quantity' => 1,
                'unit_price' => 1500.00,
                'date' => Carbon::today()->subDays(20)->setTime(12, 0),
                'notes' => 'Terminal 3 pickup.',
            ],
            [
                'reservation' => 'past-02',
                'category' => FolioChargeCategory::Restaurant,
                'description' => 'Lobby Lounge Beverages & Tapas',
                'quantity' => 1,
                'unit_price' => 2100.00,
                'date' => Carbon::today()->subDays(14)->setTime(21, 0),
                'notes' => 'Late night dining.',
            ],
        ];

        foreach ($incidentals as $item) {
            $reservation = $reservations[$item['reservation']] ?? null;
            if (! $reservation) {
                continue;
            }

            FolioCharge::create([
                'reservation_id' => $reservation->id,
                'charge_category' => $item['category'],
                'description' => $item['description'],
                'quantity' => $item['quantity'],
                'unit_price' => $item['unit_price'],
                'total_amount' => $item['quantity'] * $item['unit_price'],
                'charge_date' => $item['date'],
                'created_by_user_id' => $staffUser?->id,
                'notes' => $item['notes'],
                'status' => FolioChargeStatus::Active,
            ]);
        }
    }

    /**
     * Seed payment verifications.
     *
     * @param  array<string, Payment>  $payments
     * @param  array<string, Reservation>  $reservations
     * @param  array<string, User>  $users
     */
    private function seedPaymentVerifications(array $payments, array $reservations, array $users): void
    {
        $verifier = $users['manager'] ?? $users['super_admin'] ?? null;

        $configs = [
            ['ref' => 'GV-DEMO-03-01', 'res' => 'past-03', 'status' => 'verified', 'reason' => null, 'notes' => 'Bank transfer verified with transaction slip.'],
            ['ref' => 'GV-DEMO-08-01', 'res' => 'arrival-today-01', 'status' => 'verified', 'reason' => null, 'notes' => 'Advance 50% deposit confirmed via BDO Online.'],
            ['ref' => 'GV-DEMO-10-01', 'res' => 'upcoming-01', 'status' => 'verified', 'reason' => null, 'notes' => 'Reservation deposit verified.'],
            ['ref' => 'GV-DEMO-11-01', 'res' => 'upcoming-02', 'status' => 'pending', 'reason' => null, 'notes' => 'Awaiting bank clearance confirmation.'],
            ['ref' => 'GV-DEMO-17-01', 'res' => 'past-05', 'status' => 'verified', 'reason' => null, 'notes' => 'Settlement verified during past check-out.'],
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

        // Add 1 pending verification on current-01 for review demonstration
        if (isset($payments['GV-DEMO-05-01'], $reservations['current-01'])) {
            PaymentVerification::create([
                'payment_id' => $payments['GV-DEMO-05-01']->id,
                'reservation_id' => $reservations['current-01']->id,
                'status' => 'pending',
                'verified_by_user_id' => null,
                'verified_at' => null,
                'rejection_reason' => null,
                'notes' => 'Credit card pre-authorization slip attached.',
            ]);
        }
    }

    /**
     * Seed room moves history.
     *
     * @param  array<string, Reservation>  $reservations
     * @param  array<int, Room>  $rooms
     * @param  array<string, User>  $users
     */
    private function seedRoomMoves(array $reservations, array $rooms, array $users): void
    {
        $staffUser = $users['front_desk'] ?? $users['manager'] ?? null;

        $moves = [
            [
                'reservation' => 'current-01',
                'from' => 104,
                'to' => 101,
                'reason' => 'Guest requested single room facing garden courtyard',
                'notes' => 'Front desk accommodated request at check-in.',
                'moved_at' => Carbon::yesterday()->setTime(15, 0),
            ],
            [
                'reservation' => 'current-02',
                'from' => 103,
                'to' => 102,
                'reason' => 'Plumbing maintenance inspection scheduled in Room 103',
                'notes' => 'Moved before guest arrival.',
                'moved_at' => Carbon::today()->subDays(2)->setTime(11, 30),
            ],
            [
                'reservation' => 'departure-today',
                'from' => 201,
                'to' => 105,
                'reason' => 'Family requested lower floor accessibility for stroller',
                'notes' => 'Moved to ground floor Deluxe Room 105.',
                'moved_at' => Carbon::today()->subDays(2)->setTime(16, 45),
            ],
            [
                'reservation' => 'past-01',
                'from' => 202,
                'to' => 101,
                'reason' => 'Guest requested early check-in on ready room',
                'notes' => 'Room 101 was inspected and available first.',
                'moved_at' => Carbon::today()->subDays(20)->setTime(13, 0),
            ],
            [
                'reservation' => 'past-04',
                'from' => 203,
                'to' => 104,
                'reason' => 'Air conditioning adjustment required',
                'notes' => 'Moved to Room 104.',
                'moved_at' => Carbon::today()->subDays(7)->setTime(18, 0),
            ],
        ];

        foreach ($moves as $move) {
            $reservation = $reservations[$move['reservation']] ?? null;
            $fromRoom = $rooms[$move['from']] ?? null;
            $toRoom = $rooms[$move['to']] ?? null;

            if ($reservation && $fromRoom && $toRoom) {
                RoomMove::create([
                    'reservation_id' => $reservation->id,
                    'from_room_id' => $fromRoom->id,
                    'to_room_id' => $toRoom->id,
                    'user_id' => $staffUser?->id,
                    'reason' => $move['reason'],
                    'notes' => $move['notes'],
                    'moved_at' => $move['moved_at'],
                ]);
            }
        }
    }

    /**
     * Seed guest merges history.
     *
     * @param  array<string, Guest>  $guests
     * @param  array<string, User>  $users
     */
    private function seedGuestMerges(array $guests, array $users): void
    {
        $staffUser = $users['manager'] ?? $users['super_admin'] ?? null;

        // Create 3 temporary secondary guest records that were merged into existing surviving profiles
        $duplicate1 = Guest::create([
            'first_name' => 'Julian',
            'last_name' => 'Mercer Jr.',
            'email' => 'julian.duplicate@example.test',
            'phone' => '+63 917 555 9901',
            'city' => 'Manila',
            'country' => 'Philippines',
            'id_type' => GuestIdType::Passport,
            'id_number' => 'PASS-DUP-01',
            'is_active' => false,
            'merged_into_guest_id' => $guests['atwo']->id,
            'merged_at' => now()->subDays(5),
            'notes' => 'Merged into primary guest profile.',
        ]);

        $duplicate2 = Guest::create([
            'first_name' => 'Sofia M.',
            'last_name' => 'Ramirez',
            'email' => 'sofia.duplicate@example.test',
            'phone' => '+63 917 555 9902',
            'city' => 'Makati',
            'country' => 'Philippines',
            'id_type' => GuestIdType::NationalId,
            'id_number' => 'NAT-DUP-02',
            'is_active' => false,
            'merged_into_guest_id' => $guests['sofia']->id,
            'merged_at' => now()->subDays(12),
            'notes' => 'Merged into primary guest profile.',
        ]);

        $duplicate3 = Guest::create([
            'first_name' => 'Daniel',
            'last_name' => 'de la Cruz',
            'email' => 'daniel.duplicate@example.test',
            'phone' => '+63 917 555 9903',
            'city' => 'Quezon City',
            'country' => 'Philippines',
            'id_type' => GuestIdType::DriverLicense,
            'id_number' => 'DL-DUP-03',
            'is_active' => false,
            'merged_into_guest_id' => $guests['daniel']->id,
            'merged_at' => now()->subDays(18),
            'notes' => 'Merged into primary guest profile.',
        ]);

        GuestMerge::create([
            'source_guest_id' => $duplicate1->id,
            'surviving_guest_id' => $guests['atwo']->id,
            'user_id' => $staffUser?->id ?? 1,
            'reason' => 'Online reservation created duplicate profile; merged with loyalty record.',
            'notes' => 'Consolidated stay history and contact records.',
            'reservations_moved_count' => 1,
        ]);

        GuestMerge::create([
            'source_guest_id' => $duplicate2->id,
            'surviving_guest_id' => $guests['sofia']->id,
            'user_id' => $staffUser?->id ?? 1,
            'reason' => 'Middle initial variation upon phone booking.',
            'notes' => 'Verified against National ID number.',
            'reservations_moved_count' => 0,
        ]);

        GuestMerge::create([
            'source_guest_id' => $duplicate3->id,
            'surviving_guest_id' => $guests['daniel']->id,
            'user_id' => $staffUser?->id ?? 1,
            'reason' => 'Typo in surname prefix during front desk inquiry.',
            'notes' => 'Merged successfully into master profile.',
            'reservations_moved_count' => 1,
        ]);
    }

    /**
     * Seed 5 historical Night Audit runs.
     *
     * @param  array<string, User>  $users
     */
    private function seedNightAudits(array $users): void
    {
        $auditor = $users['manager'] ?? $users['super_admin'] ?? null;
        $today = CarbonImmutable::today();

        for ($i = 5; $i >= 1; $i--) {
            $date = $today->subDays($i)->toDateString();

            NightAudit::create([
                'audit_date' => $date,
                'status' => NightAuditStatus::Completed,
                'run_by_user_id' => $auditor?->id,
                'arrivals_total' => 4 + ($i % 3),
                'arrivals_checked_in' => 4 + ($i % 3),
                'arrivals_no_show' => 0,
                'departures_total' => 3 + ($i % 2),
                'departures_checked_out' => 3 + ($i % 2),
                'departures_pending' => 0,
                'in_house_total' => 5 + $i,
                'overstays_count' => 0,
                'rooms_occupied' => 5 + $i,
                'rooms_available' => 38 - $i,
                'rooms_cleaning' => 2,
                'rooms_maintenance' => 1,
                'accommodation_revenue' => 28500.00 + ($i * 1800),
                'incidental_revenue' => 4200.00 + ($i * 450),
                'total_revenue' => 32700.00 + ($i * 2250),
                'payments_collected' => 31000.00 + ($i * 2100),
                'outstanding_balances' => 1700.00 + ($i * 150),
                'notes' => "Daily Night Audit for {$date} closed successfully. All room charges posted.",
                'completed_at' => Carbon::parse($date)->addDay()->setTime(2, 30),
            ]);
        }
    }

    /**
     * Seed system audit logs.
     *
     * @param  array<string, User>  $users
     * @param  array<string, Reservation>  $reservations
     * @param  array<string, Payment>  $payments
     */
    private function seedAuditLogs(array $users, array $reservations, array $payments): void
    {
        $admin = $users['super_admin'] ?? null;
        $manager = $users['manager'] ?? null;
        $frontDesk = $users['front_desk'] ?? null;

        $logs = [
            [
                'user' => $admin,
                'action' => 'auth.login',
                'type' => User::class,
                'id' => $admin?->id,
                'description' => 'System administrator logged in from secure terminal.',
                'created_at' => now()->subHours(6),
            ],
            [
                'user' => $frontDesk,
                'action' => 'reservations.create',
                'type' => Reservation::class,
                'id' => $reservations['current-01']->id ?? 1,
                'description' => 'Front desk staff created reservation for Julian Mercer.',
                'created_at' => now()->subHours(5),
            ],
            [
                'user' => $frontDesk,
                'action' => 'checkin.perform',
                'type' => Reservation::class,
                'id' => $reservations['current-01']->id ?? 1,
                'description' => 'Checked in Julian Mercer into Room 101.',
                'created_at' => now()->subHours(4),
            ],
            [
                'user' => $frontDesk,
                'action' => 'payments.create',
                'type' => Payment::class,
                'id' => reset($payments)->id ?? 1,
                'description' => 'Processed advance deposit payment via Card.',
                'created_at' => now()->subHours(4),
            ],
            [
                'user' => $manager,
                'action' => 'night_audit.run',
                'type' => NightAudit::class,
                'id' => 1,
                'description' => 'Manager completed business day night audit run.',
                'created_at' => now()->subHours(10),
            ],
            [
                'user' => $manager,
                'action' => 'guests.merge',
                'type' => Guest::class,
                'id' => 1,
                'description' => 'Consolidated duplicate customer profile records.',
                'created_at' => now()->subDays(1),
            ],
            [
                'user' => $frontDesk,
                'action' => 'room_move.perform',
                'type' => RoomMove::class,
                'id' => 1,
                'description' => 'Moved guest from Room 104 to Room 101 upon check-in.',
                'created_at' => now()->subDays(1),
            ],
            [
                'user' => $manager,
                'action' => 'rooms.status_update',
                'type' => Room::class,
                'id' => 10,
                'description' => 'Marked Suite 205 under maintenance for AC servicing.',
                'created_at' => now()->subDays(2),
            ],
            [
                'user' => $frontDesk,
                'action' => 'checkout.perform',
                'type' => Reservation::class,
                'id' => $reservations['past-04']->id ?? 4,
                'description' => 'Processed check-out and settled folio for Lucas Bennett.',
                'created_at' => now()->subDays(7),
            ],
            [
                'user' => $admin,
                'action' => 'roles.assign',
                'type' => User::class,
                'id' => $frontDesk?->id,
                'description' => 'Assigned front_desk operational role permissions.',
                'created_at' => now()->subDays(10),
            ],
            [
                'user' => $manager,
                'action' => 'payment.verify',
                'type' => PaymentVerification::class,
                'id' => 1,
                'description' => 'Verified online bank transfer slip for advance booking.',
                'created_at' => now()->subHours(3),
            ],
            [
                'user' => $frontDesk,
                'action' => 'folio.charge',
                'type' => FolioCharge::class,
                'id' => 1,
                'description' => 'Posted restaurant dinner incidental charge to Room 101 folio.',
                'created_at' => now()->subHours(2),
            ],
            [
                'user' => $admin,
                'action' => 'system.backup',
                'type' => null,
                'id' => null,
                'description' => 'Database snapshot and backup routine executed.',
                'created_at' => now()->subHours(1),
            ],
            [
                'user' => $manager,
                'action' => 'reports.financial',
                'type' => null,
                'id' => null,
                'description' => 'Exported monthly PMS revenue and occupancy report.',
                'created_at' => now()->subDays(3),
            ],
            [
                'user' => $frontDesk,
                'action' => 'housekeeping.inspect',
                'type' => Room::class,
                'id' => 1,
                'description' => 'Inspected and certified Single Room 101 as clean.',
                'created_at' => now()->subDays(1),
            ],
        ];

        foreach ($logs as $log) {
            AuditLog::create([
                'user_id' => $log['user']?->id,
                'action' => $log['action'],
                'auditable_type' => $log['type'],
                'auditable_id' => $log['id'],
                'description' => $log['description'],
                'old_values' => null,
                'new_values' => null,
                'metadata' => ['platform' => 'Grandview PMS', 'environment' => app()->environment()],
                'ip_address' => '127.0.0.1',
                'user_agent' => 'GrandviewPMS/2026.1 (Windows NT 10.0; Win64; x64)',
                'created_at' => $log['created_at'],
            ]);
        }
    }
}
