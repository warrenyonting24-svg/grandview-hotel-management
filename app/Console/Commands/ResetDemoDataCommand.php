<?php

namespace App\Console\Commands;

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
use Database\Seeders\DemoDataSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('demo:reset {--force : Force the operation without confirmation prompt}')]
#[Description('Reset existing demo data and seed clean, interconnected Grandview Hotel demo dataset')]
class ResetDemoDataCommand extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('CRITICAL: This command cannot be executed in a production environment.');

            return self::FAILURE;
        }

        $database = config('database.connections.mysql.database');
        if ($database !== 'hotel_management' && ! app()->environment('local', 'testing')) {
            $this->error("CRITICAL: Unrecognized target database [{$database}]. Aborting for safety.");

            return self::FAILURE;
        }

        $this->info('=================================================================');
        $this->info('  GRANDVIEW HOTEL & SUITES — DEMO DATA RESET & SEEDING');
        $this->info('=================================================================');
        $this->line("Target Database: <comment>{$database}</comment>");
        $this->line('Environment:     <comment>'.app()->environment().'</comment>');

        if (! $this->option('force') && ! $this->confirm('Proceed with resetting demo operational data?', true)) {
            $this->warn('Operation cancelled by user.');

            return self::SUCCESS;
        }

        $this->info('1. Running Roles and Permissions Seeder...');
        $this->call(RolesAndPermissionsSeeder::class);

        $this->info('2. Running Demo Data Seeder (Reset & Rebuild)...');
        $this->call(DemoDataSeeder::class);

        $this->newLine();
        $this->info('✓ Demo data successfully reset and rebuilt!');
        $this->newLine();

        $this->table(
            ['Role', 'Account Name', 'Email Address', 'Demo Password'],
            [
                ['System Administrator', 'Grandview Administrator', 'admin@example.test', 'GrandviewDemo!2026'],
                ['Hotel Manager', 'Victoria Sterling', 'manager@example.test', 'GrandviewDemo!2026'],
                ['Front Desk Staff', 'Gabriel Ramos', 'frontdesk@example.test', 'GrandviewDemo!2026'],
                ['Housekeeping Staff', 'Elena Santos', 'housekeeping@example.test', 'GrandviewDemo!2026'],
                ['Guest / Customer', 'Julian Mercer', 'guest@example.test', 'GrandviewDemo!2026'],
                ['Finance Staff', 'Marcus Vance', 'finance@example.test', 'GrandviewDemo!2026'],
            ]
        );

        $this->newLine();
        $this->table(
            ['Module / Entity', 'Record Count'],
            [
                ['Users (Staff & Customers)', User::query()->count()],
                ['Rooms Inventory (9 Floors)', Room::query()->count()],
                ['Guest Profiles (CRM)', Guest::query()->count()],
                ['Reservations (All States)', Reservation::query()->count()],
                ['Folio Charges (Room & Incidentals)', FolioCharge::query()->count()],
                ['Payments & Transactions', Payment::query()->count()],
                ['Payment Verifications', PaymentVerification::query()->count()],
                ['Room Moves History', RoomMove::query()->count()],
                ['Guest Merges History', GuestMerge::query()->count()],
                ['Night Audit Runs (Historical)', NightAudit::query()->count()],
                ['System Audit Logs', AuditLog::query()->count()],
            ]
        );

        return self::SUCCESS;
    }
}
