<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\User;
use App\Services\AuditLogPresenter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    /**
     * Display a listing of system audit logs.
     */
    public function index(Request $request): Response
    {
        $filters = $request->only([
            'search',
            'action',
            'category',
            'result',
            'user_id',
            'start_date',
            'end_date',
        ]);

        $query = AuditLog::query()
            ->with(['user:id,name,email,role'])
            ->latest('id');

        $query->filterAction($filters['action'] ?? null);
        $query->filterUser($filters['user_id'] ?? null);
        $query->filterDateRange($filters['start_date'] ?? null, $filters['end_date'] ?? null);
        $query->search($filters['search'] ?? null);

        // Filter by category
        if (! empty($filters['category']) && $filters['category'] !== 'all') {
            $catKey = $filters['category'];
            if (isset(AuditLogPresenter::CATEGORIES[$catKey])) {
                $prefixes = AuditLogPresenter::CATEGORIES[$catKey]['prefixes'];
                $query->where(function ($q) use ($prefixes) {
                    foreach ($prefixes as $prefix) {
                        $q->orWhere('action', 'like', $prefix.'%');
                    }
                });
            }
        }

        // Filter by result status
        if (! empty($filters['result']) && $filters['result'] !== 'all') {
            $resultKey = $filters['result'];
            if ($resultKey === 'failed') {
                $query->where(function ($q) {
                    $q->where('action', 'like', '%reject%')
                        ->orWhere('action', 'like', '%cancel%')
                        ->orWhere('action', 'like', '%void%')
                        ->orWhere('action', 'like', '%fail%')
                        ->orWhere('action', 'like', '%lock%')
                        ->orWhere('action', 'like', '%delete%')
                        ->orWhere('description', 'like', '%discrepancy%');
                });
            } elseif ($resultKey === 'pending') {
                $query->where(function ($q) {
                    $q->where('action', 'like', '%pending%')
                        ->orWhere('action', 'like', '%submit%')
                        ->orWhere('action', 'like', '%draft%')
                        ->orWhere('action', 'like', '%otp_requested%');
                });
            } elseif ($resultKey === 'success') {
                $query->where(function ($q) {
                    $q->where('action', 'not like', '%reject%')
                        ->where('action', 'not like', '%cancel%')
                        ->where('action', 'not like', '%void%')
                        ->where('action', 'not like', '%fail%')
                        ->where('action', 'not like', '%lock%')
                        ->where('action', 'not like', '%pending%')
                        ->where('action', 'not like', '%otp_requested%')
                        ->where('description', 'not like', '%discrepancy%');
                });
            }
        }

        $paginator = $query->paginate(20)->withQueryString();

        $paginator->through(fn (AuditLog $log) => AuditLogPresenter::present($log));

        $actions = AuditLog::query()
            ->select('action')
            ->distinct()
            ->orderBy('action')
            ->pluck('action');

        $actionOptions = $actions->map(function ($action) {
            $cat = AuditLogPresenter::getCategory($action);

            return [
                'value' => $action,
                'label' => AuditLogPresenter::getHumanAction($action),
                'category' => $cat['label'],
            ];
        });

        $categories = collect(AuditLogPresenter::CATEGORIES)->map(function ($cfg, $key) {
            return [
                'value' => $key,
                'label' => $cfg['label'],
            ];
        })->values();

        $users = User::query()
            ->whereHas('auditLogs')
            ->orWhereNotNull('role')
            ->orderBy('name')
            ->get(['id', 'name', 'role'])
            ->map(function ($user) {
                $roleRaw = $user->role;
                $roleStr = $roleRaw instanceof \BackedEnum ? $roleRaw->value : (string) $roleRaw;

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'role' => $roleStr,
                    'role_label' => AuditLogPresenter::ROLE_LABELS[$roleStr] ?? ucfirst(str_replace('_', ' ', $roleStr ?: 'user')),
                ];
            });

        return Inertia::render('audit-logs/index', [
            'logs' => $paginator,
            'filters' => $filters,
            'actions' => $actions,
            'action_options' => $actionOptions,
            'categories' => $categories,
            'users' => $users,
        ]);
    }
}
