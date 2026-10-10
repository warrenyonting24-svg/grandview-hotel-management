<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Arr;

class AuditLog extends Model
{
    use HasFactory;

    public $timestamps = false;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'action',
        'auditable_type',
        'auditable_id',
        'description',
        'old_values',
        'new_values',
        'metadata',
        'ip_address',
        'user_agent',
        'created_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'old_values' => 'array',
            'new_values' => 'array',
            'metadata' => 'array',
            'created_at' => 'datetime',
        ];
    }

    /**
     * Sensitive attributes that must never be recorded into audit logs.
     *
     * @var list<string>
     */
    public static array $sensitiveAttributes = [
        'password',
        'password_confirmation',
        'current_password',
        'remember_token',
        'token',
        'secret',
        'cvc',
        'card_number',
        'user_handle_secret',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function auditable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * Scrub sensitive information from data array.
     *
     * @param  array<string, mixed>|null  $data
     * @return array<string, mixed>|null
     */
    public static function scrubSensitive(?array $data): ?array
    {
        if ($data === null) {
            return null;
        }

        return Arr::except($data, self::$sensitiveAttributes);
    }

    /**
     * Safely record an audit log entry.
     *
     * @param  array{
     *     action: string,
     *     user_id?: int|null,
     *     auditable_type?: string|null,
     *     auditable_id?: int|null,
     *     auditable?: Model|null,
     *     description?: string|null,
     *     old_values?: array<string, mixed>|null,
     *     new_values?: array<string, mixed>|null,
     *     metadata?: array<string, mixed>|null,
     *     ip_address?: string|null,
     *     user_agent?: string|null,
     * }  $params
     */
    public static function record(array $params): self
    {
        $userId = $params['user_id'] ?? auth()->id();
        $request = request();

        $auditableType = $params['auditable_type'] ?? null;
        $auditableId = $params['auditable_id'] ?? null;

        if (isset($params['auditable']) && $params['auditable'] instanceof Model) {
            $auditableType = get_class($params['auditable']);
            $auditableId = (int) $params['auditable']->getKey();
        }

        return self::create([
            'user_id' => $userId,
            'action' => $params['action'],
            'auditable_type' => $auditableType,
            'auditable_id' => $auditableId,
            'description' => $params['description'] ?? null,
            'old_values' => self::scrubSensitive($params['old_values'] ?? null),
            'new_values' => self::scrubSensitive($params['new_values'] ?? null),
            'metadata' => self::scrubSensitive($params['metadata'] ?? null),
            'ip_address' => $params['ip_address'] ?? ($request ? $request->ip() : null),
            'user_agent' => $params['user_agent'] ?? ($request ? substr((string) $request->userAgent(), 0, 500) : null),
            'created_at' => now(),
        ]);
    }

    /**
     * @param  Builder<AuditLog>  $query
     */
    public function scopeFilterAction(Builder $query, ?string $action): void
    {
        if ($action && $action !== 'all') {
            $query->where('action', $action);
        }
    }

    /**
     * @param  Builder<AuditLog>  $query
     */
    public function scopeFilterUser(Builder $query, mixed $userId): void
    {
        if ($userId && $userId !== 'all') {
            $query->where('user_id', (int) $userId);
        }
    }

    /**
     * @param  Builder<AuditLog>  $query
     */
    public function scopeFilterDateRange(Builder $query, ?string $startDate, ?string $endDate): void
    {
        if ($startDate) {
            $query->whereDate('created_at', '>=', $startDate);
        }

        if ($endDate) {
            $query->whereDate('created_at', '<=', $endDate);
        }
    }

    /**
     * @param  Builder<AuditLog>  $query
     */
    public function scopeSearch(Builder $query, ?string $search): void
    {
        if (! $search) {
            return;
        }

        $like = "%{$search}%";

        $query->where(function (Builder $query) use ($like): void {
            $query->where('action', 'like', $like)
                ->orWhere('description', 'like', $like)
                ->orWhere('auditable_type', 'like', $like)
                ->orWhere('auditable_id', 'like', $like)
                ->orWhere('ip_address', 'like', $like)
                ->orWhereHas('user', function (Builder $q) use ($like): void {
                    $q->where('name', 'like', $like)
                        ->orWhere('email', 'like', $like);
                });
        });
    }
}
