<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreStaffRequest;
use App\Http\Requests\UpdateStaffRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Response;

class UserController extends Controller
{
    public function __construct(protected StaffController $staffController) {}

    public function index(Request $request): Response
    {
        return $this->staffController->index($request);
    }

    public function create(): Response
    {
        return $this->staffController->create();
    }

    public function store(StoreStaffRequest $request): RedirectResponse
    {
        return $this->staffController->store($request);
    }

    public function show(Request $request, User $user): Response
    {
        return $this->staffController->show($request, $user);
    }

    public function edit(Request $request, User $user): Response
    {
        return $this->staffController->edit($request, $user);
    }

    public function update(UpdateStaffRequest $request, User $user): RedirectResponse
    {
        return $this->staffController->update($request, $user);
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        return $this->staffController->destroy($request, $user);
    }

    public function toggleStatus(Request $request, User $user): RedirectResponse
    {
        return $this->staffController->toggleStatus($request, $user);
    }
}
