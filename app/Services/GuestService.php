<?php

namespace App\Services;

use App\Models\Guest;
use App\Models\GuestMerge;
use App\Models\Reservation;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class GuestService
{
    /**
     * Normalize a phone number for comparison by keeping only digits and leading '+'.
     */
    public function normalizePhone(?string $phone): ?string
    {
        if (! $phone) {
            return null;
        }

        $normalized = preg_replace('/[^\d+]/', '', trim($phone));

        return $normalized !== '' ? $normalized : null;
    }

    /**
     * Normalize an email address by trimming and lowercasing.
     */
    public function normalizeEmail(?string $email): ?string
    {
        if (! $email) {
            return null;
        }

        $normalized = strtolower(trim($email));

        return $normalized !== '' ? $normalized : null;
    }

    /**
     * Find likely duplicate candidate guests for an existing guest record.
     *
     * @return Collection<int, array{guest: Guest, matched_fields: array<string, bool>, confidence: string}>
     */
    public function findDuplicatesFor(Guest $guest): Collection
    {
        $normalizedEmail = $this->normalizeEmail($guest->email);
        $normalizedPhone = $this->normalizePhone($guest->phone);
        $idNumber = trim((string) $guest->id_number);
        $firstName = trim(strtolower($guest->first_name));
        $lastName = trim(strtolower($guest->last_name));

        $candidates = Guest::query()
            ->where('id', '!=', $guest->id)
            ->whereNull('merged_into_guest_id')
            ->where(function ($query) use ($normalizedEmail, $normalizedPhone, $idNumber, $firstName, $lastName): void {
                $hasClause = false;

                if ($normalizedEmail) {
                    $query->whereRaw('LOWER(TRIM(email)) = ?', [$normalizedEmail]);
                    $hasClause = true;
                }

                if ($normalizedPhone) {
                    $digits = preg_replace('/\D/', '', $normalizedPhone);
                    $last7 = strlen($digits) >= 7 ? substr($digits, -7) : $digits;
                    $query->orWhere('phone', 'like', "%{$last7}%")
                        ->orWhereNotNull('phone');
                    $hasClause = true;
                }

                if ($idNumber !== '') {
                    $query->orWhere('id_number', $idNumber);
                    $hasClause = true;
                }

                if ($firstName !== '' && $lastName !== '') {
                    $query->orWhere(function ($q) use ($firstName, $lastName): void {
                        $q->whereRaw('LOWER(TRIM(first_name)) = ?', [$firstName])
                            ->whereRaw('LOWER(TRIM(last_name)) = ?', [$lastName]);
                    });
                    $hasClause = true;
                }

                if (! $hasClause) {
                    $query->whereRaw('1 = 0');
                }
            })
            ->get();

        $results = collect();
        $inputDigits = $normalizedPhone ? preg_replace('/\D/', '', $normalizedPhone) : '';

        foreach ($candidates as $candidate) {
            $candEmail = $this->normalizeEmail($candidate->email);
            $candPhone = $this->normalizePhone($candidate->phone);
            $candDigits = $candPhone ? preg_replace('/\D/', '', $candPhone) : '';
            $candIdNumber = trim((string) $candidate->id_number);
            $candFirstName = trim(strtolower($candidate->first_name));
            $candLastName = trim(strtolower($candidate->last_name));

            $emailMatch = ($normalizedEmail && $candEmail && $normalizedEmail === $candEmail);
            $phoneMatch = false;
            if ($inputDigits !== '' && $candDigits !== '') {
                $phoneMatch = ($inputDigits === $candDigits || str_ends_with($inputDigits, $candDigits) || str_ends_with($candDigits, $inputDigits));
            }
            $idMatch = ($idNumber !== '' && $candIdNumber !== '' && $idNumber === $candIdNumber);
            $nameMatch = ($firstName === $candFirstName && $lastName === $candLastName);

            if (! $emailMatch && ! $phoneMatch && ! $idMatch && ! $nameMatch) {
                continue;
            }

            // High confidence if email, phone, or government ID matches; medium if name matches along with another partial signal or exact name
            $isHighConfidence = $emailMatch || $phoneMatch || $idMatch;

            $reasons = [];
            if ($emailMatch) {
                $reasons[] = 'Exact email match';
            }
            if ($phoneMatch) {
                $reasons[] = 'Exact phone match';
            }
            if ($idMatch) {
                $reasons[] = 'Exact ID number match';
            }
            if ($nameMatch) {
                $reasons[] = 'Matching full name';
            }

            $results->push([
                'guest' => $candidate,
                'matched_fields' => [
                    'email' => $emailMatch,
                    'phone' => $phoneMatch,
                    'id_number' => $idMatch,
                    'name' => $nameMatch,
                ],
                'reasons' => $reasons,
                'confidence' => $isHighConfidence ? 'high' : 'medium',
            ]);
        }

        return $results->sortByDesc(fn ($item) => ($item['confidence'] === 'high' ? 2 : 1) + count(array_filter($item['matched_fields'])))->values();
    }

    /**
     * Find potential duplicate guests during creation given input attributes.
     *
     * @param  array<string, mixed>  $data
     * @return Collection<int, array{guest: Guest, matched_fields: array<string, bool>, reasons: array<int, string>, confidence: string}>
     */
    public function findPotentialDuplicatesForInput(array $data, ?int $ignoreGuestId = null): Collection
    {
        $email = $this->normalizeEmail($data['email'] ?? null);
        $phone = $this->normalizePhone($data['phone'] ?? null);
        $idNumber = trim((string) ($data['id_number'] ?? ''));
        $firstName = trim(strtolower((string) ($data['first_name'] ?? '')));
        $lastName = trim(strtolower((string) ($data['last_name'] ?? '')));

        if (! $email && ! $phone && $idNumber === '' && ($firstName === '' || $lastName === '')) {
            return collect();
        }

        $query = Guest::query()
            ->whereNull('merged_into_guest_id')
            ->where('is_active', true);

        if ($ignoreGuestId) {
            $query->where('id', '!=', $ignoreGuestId);
        }

        $query->where(function ($q) use ($email, $phone, $idNumber, $firstName, $lastName): void {
            if ($email) {
                $q->orWhereRaw('LOWER(TRIM(email)) = ?', [$email]);
            }
            if ($phone) {
                $digits = preg_replace('/\D/', '', $phone);
                $last7 = strlen($digits) >= 7 ? substr($digits, -7) : $digits;
                $q->orWhere('phone', 'like', "%{$last7}%")
                    ->orWhereNotNull('phone');
            }
            if ($idNumber !== '') {
                $q->orWhere('id_number', $idNumber);
            }
            if ($firstName !== '' && $lastName !== '') {
                $q->orWhere(function ($nameQ) use ($firstName, $lastName): void {
                    $nameQ->whereRaw('LOWER(TRIM(first_name)) = ?', [$firstName])
                        ->whereRaw('LOWER(TRIM(last_name)) = ?', [$lastName]);
                });
            }
        });

        $candidates = $query->take(50)->get();
        $results = collect();
        $inputDigits = $phone ? preg_replace('/\D/', '', $phone) : '';

        foreach ($candidates as $candidate) {
            $candEmail = $this->normalizeEmail($candidate->email);
            $candPhone = $this->normalizePhone($candidate->phone);
            $candDigits = $candPhone ? preg_replace('/\D/', '', $candPhone) : '';
            $candIdNumber = trim((string) $candidate->id_number);
            $candFirstName = trim(strtolower($candidate->first_name));
            $candLastName = trim(strtolower($candidate->last_name));

            $emailMatch = ($email && $candEmail && $email === $candEmail);
            $phoneMatch = false;
            if ($inputDigits !== '' && $candDigits !== '') {
                $phoneMatch = ($inputDigits === $candDigits || str_ends_with($inputDigits, $candDigits) || str_ends_with($candDigits, $inputDigits));
            }
            $idMatch = ($idNumber !== '' && $candIdNumber !== '' && $idNumber === $candIdNumber);
            $nameMatch = ($firstName !== '' && $lastName !== '' && $firstName === $candFirstName && $lastName === $candLastName);

            if ($emailMatch || $phoneMatch || $idMatch || $nameMatch) {
                $reasons = [];
                if ($emailMatch) {
                    $reasons[] = 'Exact email match';
                }
                if ($phoneMatch) {
                    $reasons[] = 'Exact phone match';
                }
                if ($idMatch) {
                    $reasons[] = 'Exact ID number match';
                }
                if ($nameMatch) {
                    $reasons[] = 'Matching full name';
                }

                $results->push([
                    'guest' => $candidate,
                    'matched_fields' => [
                        'email' => $emailMatch,
                        'phone' => $phoneMatch,
                        'id_number' => $idMatch,
                        'name' => $nameMatch,
                    ],
                    'reasons' => $reasons,
                    'confidence' => ($emailMatch || $phoneMatch || $idMatch) ? 'high' : 'medium',
                ]);
            }
        }

        return $results;
    }

    /**
     * Safely merge a source guest into a surviving guest.
     *
     * @throws ValidationException
     */
    public function merge(
        Guest $sourceGuest,
        Guest $survivingGuest,
        User $staffUser,
        string $reason,
        ?string $notes = null
    ): GuestMerge {
        if ($sourceGuest->id === $survivingGuest->id) {
            throw ValidationException::withMessages([
                'merge' => 'Source guest and surviving guest cannot be the same record.',
                'source_guest_id' => 'Source guest and surviving guest cannot be the same record.',
            ]);
        }

        if ($sourceGuest->merged_into_guest_id !== null) {
            throw ValidationException::withMessages([
                'merge' => 'The source guest record has already been merged into another profile.',
                'source_guest_id' => 'The source guest record has already been merged into another profile.',
            ]);
        }

        if ($survivingGuest->merged_into_guest_id !== null) {
            throw ValidationException::withMessages([
                'merge' => 'The surviving guest record has already been merged into another profile.',
                'source_guest_id' => 'The surviving guest record has already been merged into another profile.',
            ]);
        }

        // Account safety check: verify authenticated customer account linkage
        $sourceCustomerIds = $sourceGuest->reservations()
            ->whereNotNull('customer_id')
            ->pluck('customer_id')
            ->unique()
            ->values();

        $survivingCustomerIds = $survivingGuest->reservations()
            ->whereNotNull('customer_id')
            ->pluck('customer_id')
            ->unique()
            ->values();

        if ($sourceCustomerIds->isNotEmpty() && $survivingCustomerIds->isNotEmpty()) {
            $diff = $sourceCustomerIds->diff($survivingCustomerIds);
            if ($diff->isNotEmpty() || $sourceCustomerIds->count() > 1 || $survivingCustomerIds->count() > 1) {
                throw ValidationException::withMessages([
                    'merge' => 'Cannot merge guest records belonging to two different authenticated customer accounts. Customer account resolution is required.',
                    'source_guest_id' => 'Cannot merge guest records belonging to two different authenticated customer accounts. Customer account resolution is required.',
                ]);
            }
        }

        return DB::transaction(function () use ($sourceGuest, $survivingGuest, $staffUser, $reason, $notes): GuestMerge {
            // Lock records in ascending ID order to prevent deadlocks
            $firstId = min($sourceGuest->id, $survivingGuest->id);
            $secondId = max($sourceGuest->id, $survivingGuest->id);

            $first = Guest::query()->whereKey($firstId)->lockForUpdate()->firstOrFail();
            $second = Guest::query()->whereKey($secondId)->lockForUpdate()->firstOrFail();

            $lockedSource = $sourceGuest->id === $firstId ? $first : $second;
            $lockedSurviving = $survivingGuest->id === $firstId ? $first : $second;

            // Re-check after lock
            if ($lockedSource->merged_into_guest_id !== null || $lockedSurviving->merged_into_guest_id !== null) {
                throw ValidationException::withMessages([
                    'merge' => 'A guest record was merged concurrently.',
                    'source_guest_id' => 'A guest record was merged concurrently.',
                ]);
            }

            // Migrate all reservations
            $movedCount = Reservation::query()
                ->where('guest_id', $lockedSource->id)
                ->lockForUpdate()
                ->update(['guest_id' => $lockedSurviving->id]);

            // Mark source guest as merged and inactive
            $lockedSource->update([
                'merged_into_guest_id' => $lockedSurviving->id,
                'merged_at' => Carbon::now(),
                'is_active' => false,
            ]);

            // Create merge audit record
            return GuestMerge::create([
                'source_guest_id' => $lockedSource->id,
                'surviving_guest_id' => $lockedSurviving->id,
                'user_id' => $staffUser->id,
                'reason' => $reason,
                'notes' => $notes,
                'reservations_moved_count' => $movedCount,
            ]);
        });
    }
}
