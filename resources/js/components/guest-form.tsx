import { Form, Link } from '@inertiajs/react';
import { useState } from 'react';
import GuestController from '@/actions/App/Http/Controllers/GuestController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Guest, GuestIdType } from '@/types';

type Props = {
    guest?: Guest;
    idTypes: GuestIdTypeOption[];
    canToggleStatus?: boolean;
};

type GuestIdTypeOption = { value: GuestIdType; label: string };

const labelize = (value: string) =>
    value
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());

const dateInputValue = (value?: string | null) =>
    value ? value.slice(0, 10) : '';

export default function GuestForm({
    guest,
    idTypes,
    canToggleStatus = false,
}: Props) {
    const isEditing = guest !== undefined;
    const action = isEditing
        ? GuestController.update.form(guest.id)
        : GuestController.store.form();
    const [isActive, setIsActive] = useState(guest?.is_active ?? true);

    return (
        <Form
            {...action}
            options={{ preserveScroll: true }}
            className="grid gap-8"
        >
            {({ processing, errors }) => (
                <>
                    <section className="grid gap-5 border-t border-border pt-6 first:border-t-0 first:pt-0">
                        <div>
                            <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Guest information</p>
                            <h2 className="mt-1 font-serif text-xl text-foreground">Identity and contact</h2>
                            <p className="mt-1 text-sm text-muted-foreground">Identity and contact details used by the front desk.</p>
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="first_name">First name</Label>
                                <Input
                                    id="first_name"
                                    name="first_name"
                                    defaultValue={guest?.first_name}
                                    required
                                />
                                <InputError message={errors.first_name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="last_name">Last name</Label>
                                <Input
                                    id="last_name"
                                    name="last_name"
                                    defaultValue={guest?.last_name}
                                    required
                                />
                                <InputError message={errors.last_name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    defaultValue={guest?.email ?? ''}
                                />
                                <InputError message={errors.email} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="phone">Phone</Label>
                                <Input
                                    id="phone"
                                    name="phone"
                                    defaultValue={guest?.phone ?? ''}
                                />
                                <InputError message={errors.phone} />
                            </div>
                        </div>
                    </section>

                    <section className="grid gap-5 border-t border-border pt-6">
                        <div>
                            <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Address</p>
                            <h2 className="mt-1 font-serif text-xl text-foreground">Location details</h2>
                            <p className="mt-1 text-sm text-muted-foreground">Keep location information current for the guest record.</p>
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div className="grid gap-2 sm:col-span-2">
                                <Label htmlFor="address">Address</Label>
                                <Input
                                    id="address"
                                    name="address"
                                    defaultValue={guest?.address ?? ''}
                                />
                                <InputError message={errors.address} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="city">City</Label>
                                <Input
                                    id="city"
                                    name="city"
                                    defaultValue={guest?.city ?? ''}
                                />
                                <InputError message={errors.city} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="country">Country</Label>
                                <Input
                                    id="country"
                                    name="country"
                                    defaultValue={guest?.country ?? ''}
                                />
                                <InputError message={errors.country} />
                            </div>
                        </div>
                    </section>

                    <section className="grid gap-5 border-t border-border pt-6">
                        <div>
                            <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Identification</p>
                            <h2 className="mt-1 font-serif text-xl text-foreground">Stay record identity</h2>
                            <p className="mt-1 text-sm text-muted-foreground">Optional identification details for the stay record.</p>
                        </div>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="id_type">ID type</Label>
                                <select
                                    id="id_type"
                                    name="id_type"
                                    defaultValue={guest?.id_type ?? ''}
                                    className="hms-select"
                                >
                                    <option value="">Not provided</option>
                                    {idTypes.map((type) => (
                                        <option
                                            key={type.value}
                                            value={type.value}
                                        >
                                            {type.label}
                                        </option>
                                    ))}
                                </select>
                                <InputError message={errors.id_type} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="id_number">ID number</Label>
                                <Input
                                    id="id_number"
                                    name="id_number"
                                    defaultValue={guest?.id_number ?? ''}
                                />
                                <InputError message={errors.id_number} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="date_of_birth">
                                    Date of birth
                                </Label>
                                <Input
                                    id="date_of_birth"
                                    name="date_of_birth"
                                    type="date"
                                    defaultValue={dateInputValue(
                                        guest?.date_of_birth,
                                    )}
                                />
                                <InputError message={errors.date_of_birth} />
                            </div>
                        </div>
                    </section>

                    <section className="grid gap-5 border-t border-border pt-6">
                        <div>
                            <p className="text-brand-gold text-[10px] font-semibold tracking-[0.18em] uppercase">Additional</p>
                            <h2 className="mt-1 font-serif text-xl text-foreground">Notes and status</h2>
                            <p className="mt-1 text-sm text-muted-foreground">Notes for staff and front-desk continuity.</p>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="notes">Notes</Label>
                            <textarea
                                id="notes"
                                name="notes"
                                defaultValue={guest?.notes ?? ''}
                                rows={4}
                                className="hms-textarea resize-y"
                                placeholder="Optional front-desk notes"
                            />
                            <InputError message={errors.notes} />
                        </div>

                        {isEditing && canToggleStatus && (
                            <label className="flex items-center gap-3 text-sm">
                                <input
                                    type="hidden"
                                    name="is_active"
                                    value="0"
                                />
                                <Checkbox
                                    id="is_active"
                                    name="is_active"
                                    value="1"
                                    checked={isActive}
                                    onCheckedChange={(checked) =>
                                        setIsActive(checked === true)
                                    }
                                />
                                <span>Guest is active</span>
                            </label>
                        )}
                        <InputError message={errors.is_active} />
                    </section>

                    <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center">
                        <Button type="submit" disabled={processing}>
                            {processing
                                ? 'Saving...'
                                : isEditing
                                  ? 'Save changes'
                                  : 'Create guest'}
                        </Button>
                        <Button type="button" variant="outline" asChild>
                            <Link href={GuestController.index()}>Cancel</Link>
                        </Button>
                        <p className="text-muted-foreground text-sm">
                            {isEditing
                                ? 'Guest records are updated without deleting history.'
                                : 'Only first and last name are required.'}
                        </p>
                    </div>
                </>
            )}
        </Form>
    );
}

export function guestIdTypeOptions(values: GuestIdType[]): GuestIdTypeOption[] {
    return values.map((value) => ({ value, label: labelize(value) }));
}
