<?php

namespace App\Http\Controllers;

use App\Models\NightAudit;
use App\Services\NightAuditService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class NightAuditController extends Controller
{
    public function __construct(protected NightAuditService $nightAuditService) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->can('night_audit.view'), 403);

        $audits = NightAudit::with('runBy')
            ->orderByDesc('audit_date')
            ->paginate(30)
            ->withQueryString();

        $lastAuditDate = $this->nightAuditService->lastAuditDate();
        $nextAuditDate = $this->nightAuditService->nextAuditDate();
        $canRunAudit = $user?->can('night_audit.run') ?? false;

        return Inertia::render('night-audit/index', [
            'audits' => $audits,
            'lastAuditDate' => $lastAuditDate,
            'nextAuditDate' => $nextAuditDate,
            'canRunAudit' => $canRunAudit,
        ]);
    }

    public function create(Request $request): Response
    {
        abort_unless($request->user()?->can('night_audit.run'), 403);

        $nextDate = $this->nightAuditService->nextAuditDate();
        $alreadyRun = $this->nightAuditService->auditExistsForDate($nextDate);

        return Inertia::render('night-audit/create', [
            'suggestedDate' => $nextDate,
            'alreadyRun' => $alreadyRun,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->can('night_audit.run'), 403);

        $validated = $request->validate([
            'audit_date' => ['required', 'date', 'date_format:Y-m-d', 'before_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        try {
            $audit = $this->nightAuditService->run(
                $validated['audit_date'],
                $request->user()?->id,
                $validated['notes'] ?? null,
            );

            return redirect()
                ->route('night-audit.show', $audit)
                ->with('success', "Night audit for {$validated['audit_date']} completed successfully.");
        } catch (\RuntimeException $e) {
            return back()->withErrors(['audit_date' => $e->getMessage()]);
        }
    }

    public function show(Request $request, NightAudit $nightAudit): Response
    {
        abort_unless($request->user()?->can('night_audit.view'), 403);

        $dateString = $nightAudit->audit_date instanceof Carbon
            ? $nightAudit->audit_date->toDateString()
            : substr((string) $nightAudit->audit_date, 0, 10);

        $previousAudit = NightAudit::where('audit_date', '<', $dateString)
            ->orderByDesc('audit_date')
            ->first(['id', 'audit_date', 'status']);

        $nextAudit = NightAudit::where('audit_date', '>', $dateString)
            ->orderBy('audit_date')
            ->first(['id', 'audit_date', 'status']);

        return Inertia::render('night-audit/show', [
            'audit' => $nightAudit,
            'previousAudit' => $previousAudit,
            'nextAudit' => $nextAudit,
        ]);
    }
}
