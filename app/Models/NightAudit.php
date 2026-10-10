<?php

namespace App\Models;

use App\NightAuditStatus;
use Database\Factories\NightAuditFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

#[Fillable([
    'audit_date',
    'status',
    'run_by_user_id',
    'arrivals_total',
    'arrivals_checked_in',
    'arrivals_no_show',
    'departures_total',
    'departures_checked_out',
    'departures_pending',
    'in_house_total',
    'overstays_count',
    'rooms_occupied',
    'rooms_available',
    'rooms_cleaning',
    'rooms_maintenance',
    'accommodation_revenue',
    'incidental_revenue',
    'total_revenue',
    'payments_collected',
    'outstanding_balances',
    'notes',
    'completed_at',
])]
/**
 * @property int $id
 * @property string $audit_date
 * @property NightAuditStatus $status
 * @property int|null $run_by_user_id
 * @property int $arrivals_total
 * @property int $arrivals_checked_in
 * @property int $arrivals_no_show
 * @property int $departures_total
 * @property int $departures_checked_out
 * @property int $departures_pending
 * @property int $in_house_total
 * @property int $overstays_count
 * @property int $rooms_occupied
 * @property int $rooms_available
 * @property int $rooms_cleaning
 * @property int $rooms_maintenance
 * @property string $accommodation_revenue
 * @property string $incidental_revenue
 * @property string $total_revenue
 * @property string $payments_collected
 * @property string $outstanding_balances
 * @property string|null $notes
 * @property Carbon|null $completed_at
 * @property-read User|null $runBy
 */
class NightAudit extends Model
{
    /** @use HasFactory<NightAuditFactory> */
    use HasFactory;

    protected $table = 'night_audit_runs';

    /**
     * @var array<string, string>
     */
    protected $casts = [
        'audit_date' => 'date:Y-m-d',
        'status' => NightAuditStatus::class,
        'completed_at' => 'datetime',
        'accommodation_revenue' => 'decimal:2',
        'incidental_revenue' => 'decimal:2',
        'total_revenue' => 'decimal:2',
        'payments_collected' => 'decimal:2',
        'outstanding_balances' => 'decimal:2',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function runBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'run_by_user_id');
    }

    public function isCompleted(): bool
    {
        return $this->status === NightAuditStatus::Completed;
    }
}
