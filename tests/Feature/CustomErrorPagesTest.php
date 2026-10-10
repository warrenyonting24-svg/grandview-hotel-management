<?php

use App\Models\User;
use App\UserRole;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RolesAndPermissionsSeeder::class);

    // Register temporary test routes to verify 419, 429, 500, and 503 error handling
    Route::get('/_test-error/419', fn () => abort(419, 'Session Expired'));
    Route::get('/_test-error/429', fn () => abort(429, 'Too Many Requests'));
    Route::get('/_test-error/500', fn () => abort(500, 'Server Error'));
    Route::get('/_test-error/503', fn () => abort(503, 'Service Unavailable'));
});

test('HTTP 404 Not Found renders Grandview custom error page', function () {
    $response = $this->get('/non-existent-hotel-page-404');

    $response->assertNotFound();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('error')
        ->where('status', 404)
        ->where('title', 'Page or Folio Not Located')
        ->has('description')
    );
});

test('HTTP 403 Forbidden renders Grandview custom error page for unauthorized role access', function () {
    $guest = User::factory()->create([
        'role' => UserRole::Customer,
        'email_verified_at' => now(),
        'is_active' => true,
    ]);

    // Guest accessing administrative reservations route is forbidden (403)
    $response = $this->actingAs($guest)->get(route('reservations.index'));

    $response->assertForbidden();
    $response->assertInertia(fn (Assert $page) => $page
        ->component('error')
        ->where('status', 403)
        ->where('title', 'Restricted Departmental Area')
        ->has('description')
    );
});

test('HTTP 419 Page Expired renders Grandview custom error page', function () {
    $response = $this->get('/_test-error/419');

    $response->assertStatus(419);
    $response->assertInertia(fn (Assert $page) => $page
        ->component('error')
        ->where('status', 419)
        ->where('title', 'Security Session Expired')
        ->has('description')
    );
});

test('HTTP 429 Too Many Requests renders Grandview custom error page', function () {
    $response = $this->get('/_test-error/429');

    $response->assertStatus(429);
    $response->assertInertia(fn (Assert $page) => $page
        ->component('error')
        ->where('status', 429)
        ->where('title', 'Request Limit Exceeded')
        ->has('description')
    );
});

test('HTTP 500 Server Error renders Grandview custom error page without exposing stack traces', function () {
    $response = $this->get('/_test-error/500');

    $response->assertStatus(500);
    $response->assertInertia(fn (Assert $page) => $page
        ->component('error')
        ->where('status', 500)
        ->where('title', 'Internal System Exception')
        ->has('description')
    );

    // Verify response does not leak internal stack traces or database credentials
    $content = $response->getContent();
    expect($content)->not->toContain('Stack trace:')
        ->and($content)->not->toContain('vendor\\laravel\\framework');
});

test('HTTP 503 Service Unavailable renders Grandview custom error page', function () {
    $response = $this->get('/_test-error/503');

    $response->assertStatus(503);
    $response->assertInertia(fn (Assert $page) => $page
        ->component('error')
        ->where('status', 503)
        ->where('title', 'Scheduled System Maintenance')
        ->has('description')
    );
});

test('API and JSON requests receive standard JSON error responses without Inertia HTML', function () {
    $response = $this->getJson('/non-existent-api-endpoint');

    $response->assertNotFound();
    $response->assertJsonStructure(['message']);
});
