<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Amenity;
use App\Models\RoomImage;
use App\Models\RoomType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RoomTypeController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('room_types.view'), 403);

        $roomTypes = RoomType::query()
            ->withCount(['rooms', 'amenities', 'images'])
            ->withMin('rooms', 'price_per_night')
            ->withMax('rooms', 'capacity')
            ->with('images')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return Inertia::render('admin/room-types/index', [
            'roomTypes' => $roomTypes,
            'canManage' => $request->user()->can('room_types.manage'),
        ]);
    }

    public function create(Request $request): Response
    {
        abort_unless($request->user()->can('room_types.manage'), 403);

        return Inertia::render('admin/room-types/edit', [
            'roomType' => null,
            'amenities' => Amenity::orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()->can('room_types.manage'), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['nullable', 'string', 'max:100', 'alpha_dash', Rule::unique('room_types', 'slug')],
            'short_description' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:4000'],
            'bed_configuration' => ['nullable', 'string', 'max:100'],
            'size_sqm' => ['nullable', 'integer', 'min:1', 'max:2000'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active' => ['boolean'],
            'amenity_ids' => ['nullable', 'array'],
            'amenity_ids.*' => ['integer', 'exists:amenities,id'],
            'new_amenities' => ['nullable', 'string', 'max:500'],
            'images' => ['nullable', 'array'],
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $slug = $validated['slug'] ?? Str::slug($validated['name']);
        if (RoomType::where('slug', $slug)->exists()) {
            $slug .= '-'.Str::lower(Str::random(4));
        }

        DB::transaction(function () use ($validated, $slug, $request): void {
            $roomType = RoomType::create([
                'name' => $validated['name'],
                'slug' => $slug,
                'short_description' => $validated['short_description'] ?? null,
                'description' => $validated['description'] ?? null,
                'bed_configuration' => $validated['bed_configuration'] ?? null,
                'size_sqm' => $validated['size_sqm'] ?? null,
                'sort_order' => $validated['sort_order'] ?? 0,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            $this->syncAmenities($roomType, $validated['amenity_ids'] ?? [], $validated['new_amenities'] ?? null);
            $this->storeUploadedImages($roomType, $request->file('images', []));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room type created.')]);

        return to_route('admin.room-types.index');
    }

    public function edit(Request $request, RoomType $roomType): Response
    {
        abort_unless($request->user()->can('room_types.manage'), 403);

        $roomType->load(['amenities', 'images']);

        return Inertia::render('admin/room-types/edit', [
            'roomType' => $roomType,
            'amenities' => Amenity::orderBy('name')->get(),
        ]);
    }

    public function update(Request $request, RoomType $roomType): RedirectResponse
    {
        abort_unless($request->user()->can('room_types.manage'), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['required', 'string', 'max:100', 'alpha_dash', Rule::unique('room_types', 'slug')->ignore($roomType->id)],
            'short_description' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:4000'],
            'bed_configuration' => ['nullable', 'string', 'max:100'],
            'size_sqm' => ['nullable', 'integer', 'min:1', 'max:2000'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active' => ['boolean'],
            'amenity_ids' => ['nullable', 'array'],
            'amenity_ids.*' => ['integer', 'exists:amenities,id'],
            'new_amenities' => ['nullable', 'string', 'max:500'],
            'images' => ['nullable', 'array'],
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        DB::transaction(function () use ($roomType, $validated, $request): void {
            $roomType->update([
                'name' => $validated['name'],
                'slug' => $validated['slug'],
                'short_description' => $validated['short_description'] ?? null,
                'description' => $validated['description'] ?? null,
                'bed_configuration' => $validated['bed_configuration'] ?? null,
                'size_sqm' => $validated['size_sqm'] ?? null,
                'sort_order' => $validated['sort_order'] ?? 0,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            $this->syncAmenities($roomType, $validated['amenity_ids'] ?? [], $validated['new_amenities'] ?? null);
            $this->storeUploadedImages($roomType, $request->file('images', []));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Room type updated.')]);

        return to_route('admin.room-types.index');
    }

    public function destroyImage(Request $request, RoomType $roomType, RoomImage $image): RedirectResponse
    {
        abort_unless($request->user()->can('room_types.manage'), 403);
        abort_unless($image->room_type_id === $roomType->id, 404);

        if (Storage::disk('public')->exists($image->path)) {
            Storage::disk('public')->delete($image->path);
        }

        $image->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Image removed.')]);

        return back();
    }

    /**
     * @param  list<int>  $amenityIds
     */
    private function syncAmenities(RoomType $roomType, array $amenityIds, ?string $newAmenitiesRaw): void
    {
        $ids = $amenityIds;

        if ($newAmenitiesRaw) {
            $names = array_filter(array_map('trim', explode(',', $newAmenitiesRaw)));
            foreach ($names as $name) {
                $amenity = Amenity::firstOrCreate(['name' => $name]);
                $ids[] = $amenity->id;
            }
        }

        $roomType->amenities()->sync(array_unique($ids));
    }

    /**
     * @param  array<int, UploadedFile>  $files
     */
    private function storeUploadedImages(RoomType $roomType, array $files): void
    {
        if (empty($files)) {
            return;
        }

        $hasPrimary = $roomType->images()->where('is_primary', true)->exists();
        $nextOrder = ((int) $roomType->images()->max('sort_order')) + 1;

        foreach ($files as $idx => $file) {
            $path = $file->store("room-types/{$roomType->slug}", 'public');
            $roomType->images()->create([
                'path' => $path,
                'alt_text' => $roomType->name,
                'sort_order' => $nextOrder + $idx,
                'is_primary' => ! $hasPrimary && $idx === 0,
            ]);
        }
    }
}
