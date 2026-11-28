<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Cache;

#[Fillable([
    'key',
    'value',
    'group',
    'updated_by_user_id',
])]
class SystemSetting extends Model
{
    private const CACHE_KEY = 'system_settings.all';

    /**
     * @return BelongsTo<User, $this>
     */
    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by_user_id');
    }

    /**
     * Retrieve all settings as a key-value map.
     *
     * @return array<string, ?string>
     */
    public static function allMap(): array
    {
        return Cache::remember(self::CACHE_KEY, 300, function (): array {
            return self::query()->pluck('value', 'key')->all();
        });
    }

    public static function getValue(string $key, ?string $default = null): ?string
    {
        $map = self::allMap();

        return $map[$key] ?? $default;
    }

    public static function getInt(string $key, int $default): int
    {
        $val = self::getValue($key);

        return is_numeric($val) ? (int) $val : $default;
    }

    public static function setValue(string $key, ?string $value, string $group = 'general', ?int $userId = null): void
    {
        self::query()->updateOrCreate(
            ['key' => $key],
            [
                'value' => $value,
                'group' => $group,
                'updated_by_user_id' => $userId,
            ],
        );

        Cache::forget(self::CACHE_KEY);
    }
}
