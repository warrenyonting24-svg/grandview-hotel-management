<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Room types that previously existed only as the `RoomType` enum.
     *
     * @var array<string, array{name: string, sort: int}>
     */
    private const LEGACY_TYPES = [
        'single' => ['name' => 'Single Room', 'sort' => 1],
        'twin' => ['name' => 'Twin Room', 'sort' => 2],
        'double' => ['name' => 'Double Room', 'sort' => 3],
        'deluxe' => ['name' => 'Deluxe Room', 'sort' => 4],
        'suite' => ['name' => 'Suite', 'sort' => 5],
    ];

    /**
     * Run the migrations.
     *
     * Additive only: the legacy `rooms.room_type` string column is kept until
     * the old enum is fully retired.
     */
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->foreignId('room_type_id')->nullable()->after('room_number')->constrained('room_types')->restrictOnDelete();
        });

        foreach (self::LEGACY_TYPES as $slug => $type) {
            DB::table('room_types')->insertOrIgnore([
                'name' => $type['name'],
                'slug' => $slug,
                'sort_order' => $type['sort'],
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $typeIds = DB::table('room_types')->pluck('id', 'slug');

        foreach ($typeIds as $slug => $id) {
            DB::table('rooms')->where('room_type', $slug)->update(['room_type_id' => $id]);
        }

        $unmapped = DB::table('rooms')->whereNull('room_type_id')->count();

        if ($unmapped > 0) {
            throw new RuntimeException("{$unmapped} room(s) have a room_type value that could not be mapped to a room_types row.");
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->dropConstrainedForeignId('room_type_id');
        });
    }
};
