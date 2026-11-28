<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tables scheduled for retirement in Phase 6; archived before any data changes.
     *
     * @var list<string>
     */
    private const ARCHIVE_TABLES = [
        'folio_charges',
        'night_audit_runs',
        'cash_reconciliations',
        'cash_reconciliation_payments',
        'room_moves',
        'guest_merges',
    ];

    public function up(): void
    {
        // 1. Archive legacy PMS tables to storage/app/archive/ as JSON snapshots
        $archiveDir = storage_path('app/archive');
        File::ensureDirectoryExists($archiveDir);
        $timestamp = now()->format('Ymd_His');

        foreach (self::ARCHIVE_TABLES as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $rows = DB::table($table)->get()->all();
            File::put(
                "{$archiveDir}/{$table}_{$timestamp}.json",
                json_encode($rows, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
            );
        }

        // 2. Fold non-room folio charges into reservations.total_amount (D-3)
        if (Schema::hasTable('folio_charges')) {
            $extras = DB::table('folio_charges')
                ->where('status', 'active')
                ->where('charge_category', '!=', 'room')
                ->selectRaw('reservation_id, SUM(total_amount) as extra_sum')
                ->groupBy('reservation_id')
                ->get();

            foreach ($extras as $extra) {
                $reservation = DB::table('reservations')->where('id', $extra->reservation_id)->first();
                if (! $reservation) {
                    continue;
                }

                $roomChargesSum = DB::table('folio_charges')
                    ->where('reservation_id', $extra->reservation_id)
                    ->where('status', 'active')
                    ->where('charge_category', 'room')
                    ->sum('total_amount');

                $baseAmount = (float) $roomChargesSum > 0 ? (string) $roomChargesSum : (string) $reservation->total_amount;
                $newTotal = bcadd($baseAmount, (string) $extra->extra_sum, 2);

                DB::table('reservations')
                    ->where('id', $extra->reservation_id)
                    ->update(['total_amount' => $newTotal]);
            }
        }

        // 3. Remap reservation statuses
        DB::table('reservations')->where('status', 'checked_out')->update(['status' => 'completed']);
        DB::table('reservations')->where('status', 'checked_in')->update([
            'status' => 'confirmed',
            'confirmed_at' => DB::raw('COALESCE(confirmed_at, checked_in_at, created_at)'),
        ]);
        DB::table('reservations')->where('status', 'no_show')->update([
            'status' => 'cancelled',
            'cancelled_at' => DB::raw('COALESCE(cancelled_at, no_show_at, updated_at)'),
            'cancellation_reason' => DB::raw("COALESCE(cancellation_reason, 'Marked as no-show in legacy PMS')"),
        ]);

        // 4. Remap room statuses (occupancy is now derived from confirmed reservations)
        DB::table('rooms')
            ->where('status', '!=', 'maintenance')
            ->update(['status' => 'available']);

        // 5. Remap payment statuses (voided -> rejected)
        DB::table('payments')
            ->where('status', 'voided')
            ->update(['status' => 'rejected']);
    }

    public function down(): void
    {
        // Additive/data-normalization migration; pre-migration dump is in storage/app/backups/
    }
};
