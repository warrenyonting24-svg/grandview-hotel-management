import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    BedDouble,
    CalendarCheck,
    CalendarX2,
    Check,
    CheckCircle2,
    Clock,
    CreditCard,
    FileText,
    Info,
    Shield,
    ShieldCheck,
    Sparkles,
    User,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import CustomerBookingController, {
    reservations as reservationsIndex,
} from '@/actions/App/Http/Controllers/CustomerBookingController';
import { BookingProgress, DEFAULT_BOOKING_STEPS } from '@/components/booking/booking-progress';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { PageShell } from '@/components/page-shell';
import RoomImage from '@/components/room-image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { GuestIdType, PaymentMethod, Room } from '@/types';

type Props = {
    rooms: Room[];
    paymentMethods: PaymentMethod[];
    guestIdTypes: GuestIdType[];
    dates: { check_in_date: string; check_out_date: string };
    adults?: number;
    children?: number;
    selectedRoomId?: number | null;
    selectionError?: string | null;
};

const formatCurrency = (amount: number) =>
    `₱${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const roomTypeSlug = (val: unknown): string => {
    if (typeof val === 'string') return val;
    if (val && typeof val === 'object') {
        const obj = val as { slug?: string; name?: string };
        return obj.slug ?? obj.name ?? '';
    }
    return '';
};

const labelize = (value: unknown) =>
    roomTypeSlug(value).replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatRoomTypeName = (type: unknown) => {
    const clean = labelize(type);
    if (clean.toLowerCase() === 'suite') {
        return 'Suite';
    }
    return `${clean} Room`;
};

const getBedInfo = (roomType: unknown) => {
    switch (roomTypeSlug(roomType).toLowerCase()) {
        case 'single':
            return '1 Single Bed';
        case 'twin':
            return '2 Twin Beds';
        case 'double':
            return '1 Queen Bed';
        case 'deluxe':
            return '1 King Bed';
        case 'suite':
            return '1 King Bed';
        default:
            return null;
    }
};

const fallbackTypeImages: Record<string, string> = {
    single: '/storage/rooms/room-101.jpg',
    twin: '/storage/rooms/room-102.jpg',
    double: '/storage/rooms/room-103.jpg',
    deluxe: '/storage/rooms/room-105.jpg',
    suite: '/storage/rooms/room-201.jpg',
};

const STEPS = [
    { number: 1, key: 'room', label: 'Room' },
    { number: 2, key: 'details', label: 'Stay Details' },
    { number: 3, key: 'review', label: 'Review' },
    { number: 4, key: 'payment', label: 'Payment' },
    { number: 5, key: 'confirmed', label: 'Confirmation' },
] as const;

export default function CustomerBooking({
    rooms,
    paymentMethods,
    guestIdTypes,
    dates,
    adults = 1,
    children = 0,
    selectedRoomId,
    selectionError,
}: Props) {
    const { auth } = usePage<{ auth?: { user?: { name?: string; email?: string } } }>().props;

    const [userFirstName, userLastName] = useMemo(() => {
        if (!auth?.user?.name) return ['', ''];
        const parts = auth.user.name.trim().split(/\s+/);
        if (parts.length === 1) return [parts[0], ''];
        return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
    }, [auth?.user?.name]);

    // Active wizard step: 1 (Room) -> 2 (Stay Details) -> 3 (Review) -> 4 (Payment)
    const [currentStep, setCurrentStep] = useState<number>(selectedRoomId ? 2 : 1);

    // Form inputs state
    const [roomId, setRoomId] = useState(selectedRoomId ? String(selectedRoomId) : '');
    const [checkInDate, setCheckInDate] = useState(dates.check_in_date);
    const [checkOutDate, setCheckOutDate] = useState(dates.check_out_date);
    const [adultsCount, setAdultsCount] = useState(adults);
    const [childrenCount, setChildrenCount] = useState(children);

    // Guest details state
    const [firstName, setFirstName] = useState(userFirstName);
    const [lastName, setLastName] = useState(userLastName);
    const [email, setEmail] = useState(auth?.user?.email || '');
    const [phone, setPhone] = useState('');
    const [address, setAddress] = useState('');
    const [city, setCity] = useState('');
    const [country, setCountry] = useState('Philippines');
    const [idType, setIdType] = useState('');
    const [idNumber, setIdNumber] = useState('');
    const [dateOfBirth, setDateOfBirth] = useState('');
    const [specialRequests, setSpecialRequests] = useState('');

    // Payment state
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
    const [referenceNumber, setReferenceNumber] = useState('');
    const [paymentNotes, setPaymentNotes] = useState('');

    // Client-side validation errors
    const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
    const [isUpdating, setIsUpdating] = useState(false);

    useEffect(() => {
        if (selectedRoomId) {
            setRoomId(String(selectedRoomId));
        } else if (selectionError) {
            setRoomId('');
            setCurrentStep(1);
        }
    }, [selectedRoomId, selectionError]);

    useEffect(() => {
        setCheckInDate(dates.check_in_date);
        setCheckOutDate(dates.check_out_date);
    }, [dates.check_in_date, dates.check_out_date]);

    useEffect(() => {
        setAdultsCount(adults);
    }, [adults]);

    useEffect(() => {
        setChildrenCount(children);
    }, [children]);

    const selectedRoom = rooms.find((room) => String(room.id) === roomId);

    const nights = useMemo(() => {
        if (!checkInDate || !checkOutDate) return 0;
        const start = new Date(`${checkInDate}T00:00:00`);
        const end = new Date(`${checkOutDate}T00:00:00`);
        return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
    }, [checkInDate, checkOutDate]);

    const minCheckOutDate = useMemo(() => {
        if (!checkInDate) return '';
        const d = new Date(`${checkInDate}T00:00:00`);
        d.setDate(d.getDate() + 1);
        return d.toISOString().split('T')[0];
    }, [checkInDate]);

    const total = nights * Number(selectedRoom?.price_per_night ?? 0);

    const updateAvailability = (
        newIn: string,
        newOut: string,
        newAdults: number,
        newChildren: number,
        currentRoomId?: string
    ) => {
        if (!newIn || !newOut || newIn >= newOut) {
            return;
        }

        setIsUpdating(true);
        router.get(
            CustomerBookingController.create.url(),
            {
                check_in_date: newIn,
                check_out_date: newOut,
                adults: newAdults,
                children: newChildren,
                room_id: currentRoomId ? Number(currentRoomId) : undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                only: ['rooms', 'selectedRoomId', 'selectionError', 'dates', 'adults', 'children'],
                onFinish: () => setIsUpdating(false),
            }
        );
    };

    const handleCheckInChange = (newIn: string) => {
        setCheckInDate(newIn);
        let adjustedOut = checkOutDate;
        if (newIn >= checkOutDate) {
            const nextDay = new Date(`${newIn}T00:00:00`);
            nextDay.setDate(nextDay.getDate() + 1);
            adjustedOut = nextDay.toISOString().split('T')[0];
            setCheckOutDate(adjustedOut);
        }
        updateAvailability(newIn, adjustedOut, adultsCount, childrenCount, roomId);
    };

    const handleCheckOutChange = (newOut: string) => {
        setCheckOutDate(newOut);
        if (newOut > checkInDate) {
            updateAvailability(checkInDate, newOut, adultsCount, childrenCount, roomId);
        }
    };

    const handleAdultsChange = (val: number) => {
        const parsed = Math.max(1, val);
        setAdultsCount(parsed);
        updateAvailability(checkInDate, checkOutDate, parsed, childrenCount, roomId);
    };

    const handleChildrenChange = (val: number) => {
        const parsed = Math.max(0, val);
        setChildrenCount(parsed);
        updateAvailability(checkInDate, checkOutDate, adultsCount, parsed, roomId);
    };

    // Step 1: Select room action -> automatically advances to Step 2
    const handleSelectRoomAndProceed = (id: number) => {
        setRoomId(String(id));
        setStepErrors({});
        setCurrentStep(2);
        window.scrollTo({ top: 120, behavior: 'smooth' });
    };

    // Validation before moving Step 2 -> Step 3
    const handleProceedToReview = () => {
        const errors: Record<string, string> = {};

        if (!roomId) {
            errors.roomId = 'Please choose a room before proceeding.';
        }
        if (!checkInDate) {
            errors.checkInDate = 'Please specify your check-in date.';
        }
        if (!checkOutDate) {
            errors.checkOutDate = 'Please specify your check-out date.';
        }
        if (nights < 1) {
            errors.checkOutDate = 'Check-out date must be at least one day after check-in.';
        }
        if (!firstName.trim()) {
            errors.firstName = 'First name is required.';
        }
        if (!lastName.trim()) {
            errors.lastName = 'Last name is required.';
        }

        if (Object.keys(errors).length > 0) {
            setStepErrors(errors);
            return;
        }

        setStepErrors({});
        setCurrentStep(3);
        window.scrollTo({ top: 120, behavior: 'smooth' });
    };

    // Validation before moving Step 3 -> Step 4
    const handleProceedToPayment = () => {
        setCurrentStep(4);
        window.scrollTo({ top: 120, behavior: 'smooth' });
    };

    // Step navigation guard
    const goToStep = (stepNumber: number) => {
        if (stepNumber === 1) {
            setCurrentStep(1);
            return;
        }
        if (stepNumber === 2 && roomId) {
            setCurrentStep(2);
            return;
        }
        if (stepNumber === 3 && roomId && firstName && lastName && nights > 0) {
            setCurrentStep(3);
            return;
        }
        if (stepNumber === 4 && roomId && firstName && lastName && nights > 0) {
            setCurrentStep(4);
            return;
        }
    };

    return (
        <>
            <Head title="Book a Room · Grandview Hotel & Suites" />
            <PageShell className="space-y-8">
                {/* Header with clear breadcrumbs */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-6">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
                            <Sparkles className="size-3.5" aria-hidden="true" />
                            Guest Portal · Guided Reservation
                        </div>
                        <h1 className="mt-1 font-serif text-3xl sm:text-4xl text-foreground font-medium">
                            Book Your Stay
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Complete your reservation in four simple steps with real-time confirmation.
                        </p>
                    </div>

                    <Button variant="outline" size="sm" asChild className="shrink-0">
                        <Link href={reservationsIndex()}>
                            <CalendarCheck className="mr-2 size-4 text-[#C8A96B]" />
                            My Reservations
                        </Link>
                    </Button>
                </div>

                {/* Progress Stepper Indicator */}
                <div className="rounded-2xl border border-border bg-card p-3.5 shadow-xs">
                    <BookingProgress
                        currentStep={currentStep}
                        steps={[...STEPS]}
                        onStepClick={(stepNumber) => {
                            const isClickable =
                                currentStep > stepNumber ||
                                (stepNumber === 2 && Boolean(roomId)) ||
                                (stepNumber === 3 && Boolean(roomId && firstName && lastName)) ||
                                (stepNumber === 4 && Boolean(roomId && firstName && lastName));
                            if (isClickable) {
                                goToStep(stepNumber);
                            }
                        }}
                    />
                </div>

                {/* Form wrapper */}
                <Form
                    {...CustomerBookingController.store.form()}
                    options={{ preserveScroll: true }}
                    className="space-y-8"
                >
                    {({ processing, errors }) => (
                        <>
                            {/* Hidden inputs ensuring all parameters pass to controller */}
                            <input type="hidden" name="room_id" value={roomId} />
                            <input type="hidden" name="check_in_date" value={checkInDate} />
                            <input type="hidden" name="check_out_date" value={checkOutDate} />
                            <input type="hidden" name="adults" value={adultsCount} />
                            <input type="hidden" name="children" value={childrenCount} />
                            <input type="hidden" name="guest_first_name" value={firstName} />
                            <input type="hidden" name="guest_last_name" value={lastName} />
                            <input type="hidden" name="guest_email" value={email} />
                            <input type="hidden" name="guest_phone" value={phone} />
                            <input type="hidden" name="guest_address" value={address} />
                            <input type="hidden" name="guest_city" value={city} />
                            <input type="hidden" name="guest_country" value={country} />
                            <input type="hidden" name="guest_id_type" value={idType} />
                            <input type="hidden" name="guest_id_number" value={idNumber} />
                            <input type="hidden" name="guest_date_of_birth" value={dateOfBirth} />
                            <input type="hidden" name="guest_notes" value={specialRequests} />
                            <input type="hidden" name="special_requests" value={specialRequests} />
                            <input type="hidden" name="payment_method" value={selectedPaymentMethod} />
                            <input type="hidden" name="reference_number" value={referenceNumber} />
                            <input type="hidden" name="payment_notes" value={paymentNotes} />

                            {/* Global Form Server Error Banner if any */}
                            {(errors.room_id ||
                                errors.check_in_date ||
                                errors.check_out_date ||
                                errors.payment_method ||
                                selectionError) && (
                                <div
                                    role="alert"
                                    className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                                >
                                    <p className="font-semibold text-sm">Please resolve the following issues:</p>
                                    <ul className="mt-1.5 list-disc pl-5 space-y-1">
                                        {selectionError && <li>{selectionError}</li>}
                                        {errors.room_id && <li>{errors.room_id}</li>}
                                        {errors.check_in_date && <li>{errors.check_in_date}</li>}
                                        {errors.check_out_date && <li>{errors.check_out_date}</li>}
                                        {errors.payment_method && <li>{errors.payment_method}</li>}
                                        {errors.reference_number && <li>{errors.reference_number}</li>}
                                    </ul>
                                </div>
                            )}

                            {/* ═══════════════════════════════════════════════════ */}
                            {/* STEP 1: CHOOSE ROOM                                */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {currentStep === 1 && (
                                <section aria-labelledby="step-1-heading" className="space-y-6">
                                    {/* Stay Dates & Capacity Filter Card */}
                                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
                                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
                                            <div>
                                                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
                                                    Step 1 · Room Selection
                                                </span>
                                                <h2 id="step-1-heading" className="font-serif text-2xl text-foreground">
                                                    Choose Your Preferred Suite
                                                </h2>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    Select your desired dates to view real-time available accommodations.
                                                </p>
                                            </div>
                                            <div className="shrink-0 text-xs font-medium text-muted-foreground">
                                                {isUpdating ? (
                                                    <span className="inline-flex items-center gap-1.5 text-brand-burgundy dark:text-[#C8A96B]">
                                                        <span className="size-2 rounded-full bg-brand-burgundy dark:bg-[#C8A96B] animate-ping" />
                                                        Checking real-time availability...
                                                    </span>
                                                ) : (
                                                    <span>
                                                        {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} available for {nights} night{nights === 1 ? '' : 's'}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-5 grid gap-4 sm:grid-cols-4">
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="check_in_input" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Check-In Date
                                                </Label>
                                                <Input
                                                    id="check_in_input"
                                                    type="date"
                                                    min={dates.check_in_date || new Date().toISOString().split('T')[0]}
                                                    value={checkInDate}
                                                    onChange={(e) => handleCheckInChange(e.target.value)}
                                                    required
                                                    className="border-input bg-background text-foreground font-mono text-xs"
                                                />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="check_out_input" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Check-Out Date
                                                </Label>
                                                <Input
                                                    id="check_out_input"
                                                    type="date"
                                                    min={minCheckOutDate}
                                                    value={checkOutDate}
                                                    onChange={(e) => handleCheckOutChange(e.target.value)}
                                                    required
                                                    className="border-input bg-background text-foreground font-mono text-xs"
                                                />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="adults_input" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Adults
                                                </Label>
                                                <Input
                                                    id="adults_input"
                                                    type="number"
                                                    min={1}
                                                    max={10}
                                                    value={adultsCount}
                                                    onChange={(e) => handleAdultsChange(parseInt(e.target.value, 10))}
                                                    className="border-input bg-background text-foreground text-xs"
                                                />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="children_input" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                    Children
                                                </Label>
                                                <Input
                                                    id="children_input"
                                                    type="number"
                                                    min={0}
                                                    max={10}
                                                    value={childrenCount}
                                                    onChange={(e) => handleChildrenChange(parseInt(e.target.value, 10))}
                                                    className="border-input bg-background text-foreground text-xs"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Available Rooms Grid */}
                                    {rooms.length === 0 ? (
                                        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-xs">
                                            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                                                <CalendarX2 className="size-6" />
                                            </div>
                                            <h3 className="mt-4 font-serif text-2xl text-foreground">
                                                No rooms available for these dates
                                            </h3>
                                            <p className="mx-auto mt-2 max-w-md text-xs text-muted-foreground leading-relaxed">
                                                All accommodations are fully booked between {formatDate(checkInDate)} and {formatDate(checkOutDate)}. Please adjust your dates above to view availability.
                                            </p>
                                        </div>
                                    ) : (
                                        <div
                                            className={cn(
                                                'grid gap-6 sm:grid-cols-2 lg:grid-cols-3 transition-opacity duration-200',
                                                isUpdating && 'opacity-60 pointer-events-none'
                                            )}
                                        >
                                            {rooms.map((room) => {
                                                const isSelected = String(room.id) === roomId;
                                                const roomTypeName = formatRoomTypeName(room.room_type);
                                                const bedInfo = getBedInfo(room.room_type);
                                                const imageSrc =
                                                    room.image_url ||
                                                    fallbackTypeImages[roomTypeSlug(room.room_type).toLowerCase()] ||
                                                    null;

                                                return (
                                                    <article
                                                        key={room.id}
                                                        className={cn(
                                                            'group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs transition-all duration-200',
                                                            isSelected
                                                                ? 'border-[#C8A96B] ring-2 ring-[#C8A96B]/50'
                                                                : 'border-border hover:border-[#C8A96B]/60 hover:shadow-md'
                                                        )}
                                                    >
                                                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted/40">
                                                            <RoomImage
                                                                src={imageSrc}
                                                                alt={`Room ${room.room_number} - ${roomTypeName}`}
                                                                interactive
                                                                className="size-full rounded-none"
                                                            />
                                                            <div className="absolute top-3 left-3 flex items-center gap-1.5">
                                                                <span className="rounded-md bg-[#0F1C2E]/85 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[#C8A96B] uppercase backdrop-blur-xs">
                                                                    Floor {room.floor}
                                                                </span>
                                                            </div>
                                                            <div className="absolute top-3 right-3 flex items-center gap-1.5">
                                                                <span className="rounded-md bg-white/95 dark:bg-[#0F1C2E]/95 px-2.5 py-1 text-[11px] font-semibold text-[#0F1C2E] dark:text-[#F8F5EF] shadow-xs backdrop-blur-xs">
                                                                    Room {room.room_number}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                                                            <div className="space-y-1.5">
                                                                <div className="flex items-center justify-between">
                                                                    <h3 className="font-serif text-xl font-medium text-foreground">
                                                                        {roomTypeName}
                                                                    </h3>
                                                                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                                                        {room.capacity} {room.capacity === 1 ? 'Guest' : 'Guests'}
                                                                    </span>
                                                                </div>

                                                                {bedInfo && (
                                                                    <p className="text-xs text-[#C8A96B] font-medium">
                                                                        {bedInfo}
                                                                    </p>
                                                                )}

                                                                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                                                                    {room.description ||
                                                                        `Luxury accommodation on floor ${room.floor} offering serene city vistas and personalized amenities.`}
                                                                </p>
                                                            </div>

                                                            <div className="flex items-center justify-between border-t border-border pt-3.5">
                                                                <div>
                                                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                                        Nightly Rate
                                                                    </p>
                                                                    <p className="font-serif text-lg font-semibold text-foreground">
                                                                        {formatCurrency(Number(room.price_per_night))}
                                                                    </p>
                                                                </div>

                                                                <Button
                                                                    type="button"
                                                                    variant={isSelected ? 'gold' : 'default'}
                                                                    size="sm"
                                                                    onClick={() => handleSelectRoomAndProceed(room.id)}
                                                                    className="cursor-pointer font-semibold shadow-xs"
                                                                >
                                                                    {isSelected ? (
                                                                        <>
                                                                            <Check className="mr-1 size-3.5" />
                                                                            Selected · Next
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            Select Room
                                                                            <ArrowRight className="ml-1 size-3.5" />
                                                                        </>
                                                                    )}
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* ═══════════════════════════════════════════════════ */}
                            {/* STEP 2: STAY & GUEST DETAILS                       */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {currentStep === 2 && (
                                <section aria-labelledby="step-2-heading" className="space-y-6">
                                    {/* Room Chosen Top Summary */}
                                    {selectedRoom && (
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[#C8A96B]/40 bg-muted/40 p-4.5 dark:border-[#8C6D27]/40 shadow-xs">
                                            <div className="flex items-center gap-3.5">
                                                <div className="size-12 overflow-hidden rounded-xl bg-muted shrink-0">
                                                    <RoomImage
                                                        src={selectedRoom.image_url}
                                                        alt={`Room ${selectedRoom.room_number}`}
                                                        className="size-full object-cover"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8C6D27] dark:text-[#C8A96B]">
                                                        Selected Accommodation
                                                    </span>
                                                    <h3 className="font-serif text-lg font-medium text-foreground">
                                                        Room {selectedRoom.room_number} · {formatRoomTypeName(selectedRoom.room_type)}
                                                    </h3>
                                                    <p className="text-xs text-muted-foreground">
                                                        Floor {selectedRoom.floor} · {formatCurrency(Number(selectedRoom.price_per_night))}/night · {nights} nights ({formatDate(checkInDate)} – {formatDate(checkOutDate)})
                                                    </p>
                                                </div>
                                            </div>

                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setCurrentStep(1)}
                                                className="shrink-0 border-[#C8A96B]/50 hover:bg-[#C8A96B]/10"
                                            >
                                                Change Room
                                            </Button>
                                        </div>
                                    )}

                                    {/* Guest Information Form Card */}
                                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6 space-y-6">
                                        <div>
                                            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
                                                Step 2 · Stay Details & Guest Profile
                                            </span>
                                            <h2 id="step-2-heading" className="font-serif text-2xl text-foreground">
                                                Primary Guest & Contact Information
                                            </h2>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Used for guest registration, verification, and stay preparation at Grandview.
                                            </p>
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="guest_first_name" className="text-xs font-semibold text-foreground">
                                                    First Name <span className="text-red-500">*</span>
                                                </Label>
                                                <Input
                                                    id="guest_first_name"
                                                    type="text"
                                                    required
                                                    value={firstName}
                                                    onChange={(e) => setFirstName(e.target.value)}
                                                    placeholder="e.g. Warren"
                                                    className="border-input bg-background text-foreground text-xs"
                                                />
                                                {stepErrors.firstName && (
                                                    <p className="text-[11px] font-medium text-red-600">{stepErrors.firstName}</p>
                                                )}
                                                <InputError message={errors.guest_first_name} />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="guest_last_name" className="text-xs font-semibold text-foreground">
                                                    Last Name <span className="text-red-500">*</span>
                                                </Label>
                                                <Input
                                                    id="guest_last_name"
                                                    type="text"
                                                    required
                                                    value={lastName}
                                                    onChange={(e) => setLastName(e.target.value)}
                                                    placeholder="e.g. Yonting"
                                                    className="border-input bg-background text-foreground text-xs"
                                                />
                                                {stepErrors.lastName && (
                                                    <p className="text-[11px] font-medium text-red-600">{stepErrors.lastName}</p>
                                                )}
                                                <InputError message={errors.guest_last_name} />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="guest_email" className="text-xs font-semibold text-foreground">
                                                    Email Address
                                                </Label>
                                                <Input
                                                    id="guest_email"
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    placeholder="guest@example.com"
                                                    className="border-input bg-background text-foreground text-xs"
                                                />
                                                <InputError message={errors.guest_email} />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="guest_phone" className="text-xs font-semibold text-foreground">
                                                    Phone / Mobile Number
                                                </Label>
                                                <Input
                                                    id="guest_phone"
                                                    type="tel"
                                                    value={phone}
                                                    onChange={(e) => setPhone(e.target.value)}
                                                    placeholder="+63 917 123 4567"
                                                    className="border-input bg-background text-foreground text-xs"
                                                />
                                                <InputError message={errors.guest_phone} />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="guest_id_type" className="text-xs font-semibold text-foreground">
                                                    Government ID Type
                                                </Label>
                                                <select
                                                    id="guest_id_type"
                                                    value={idType}
                                                    onChange={(e) => setIdType(e.target.value)}
                                                    className="hms-select border-input bg-background text-foreground text-xs"
                                                >
                                                    <option value="">Select ID Type (Optional)...</option>
                                                    {guestIdTypes.map((type) => (
                                                        <option key={type} value={type}>
                                                            {labelize(type)}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.guest_id_type} />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label htmlFor="guest_id_number" className="text-xs font-semibold text-foreground">
                                                    ID / Passport Number
                                                </Label>
                                                <Input
                                                    id="guest_id_number"
                                                    type="text"
                                                    value={idNumber}
                                                    onChange={(e) => setIdNumber(e.target.value)}
                                                    placeholder="P1234567A"
                                                    className="border-input bg-background text-foreground text-xs"
                                                />
                                                <InputError message={errors.guest_id_number} />
                                            </div>

                                            <div className="grid gap-1.5 sm:col-span-2">
                                                <Label htmlFor="special_requests" className="text-xs font-semibold text-foreground">
                                                    Special Requests / Preferences
                                                </Label>
                                                <textarea
                                                    id="special_requests"
                                                    rows={3}
                                                    value={specialRequests}
                                                    onChange={(e) => setSpecialRequests(e.target.value)}
                                                    placeholder="Estimated arrival time, extra pillows, high floor preference, dietary notes..."
                                                    className="hms-textarea border-input bg-background text-foreground text-xs"
                                                />
                                                <InputError message={errors.special_requests} />
                                            </div>
                                        </div>

                                        {/* Bottom Navigation Buttons */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setCurrentStep(1)}
                                                className="cursor-pointer"
                                            >
                                                <ArrowLeft className="mr-1.5 size-4" />
                                                Back to Room Selection
                                            </Button>

                                            <Button
                                                type="button"
                                                variant="gold"
                                                onClick={handleProceedToReview}
                                                className="cursor-pointer font-semibold shadow-xs"
                                            >
                                                Continue to Review
                                                <ArrowRight className="ml-1.5 size-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </section>
                            )}

                            {/* ═══════════════════════════════════════════════════ */}
                            {/* STEP 3: REVIEW BOOKING                             */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {currentStep === 3 && (
                                <section aria-labelledby="step-3-heading" className="space-y-6">
                                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6 space-y-6">
                                        <div>
                                            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
                                                Step 3 · Booking Summary
                                            </span>
                                            <h2 id="step-3-heading" className="font-serif text-2xl text-foreground">
                                                Review Your Reservation Details
                                            </h2>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Please verify your stay details and room charges prior to selecting a settlement method.
                                            </p>
                                        </div>

                                        {/* Review Grid: Left Room & Guest, Right Financials */}
                                        <div className="grid gap-6 lg:grid-cols-12">
                                            <div className="lg:col-span-7 space-y-5">
                                                {/* Selected Room Card */}
                                                <div className="rounded-xl border border-border bg-muted/30 p-4.5 space-y-3">
                                                    <div className="flex items-start justify-between">
                                                        <div>
                                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8A96B]">
                                                                Room Accommodations
                                                            </span>
                                                            <h3 className="font-serif text-xl font-medium text-foreground">
                                                                Room {selectedRoom?.room_number} · {selectedRoom && formatRoomTypeName(selectedRoom.room_type)}
                                                            </h3>
                                                        </div>
                                                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                                            Floor {selectedRoom?.floor}
                                                        </span>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-border">
                                                        <div>
                                                            <p className="text-muted-foreground">Check-In</p>
                                                            <p className="font-semibold text-foreground">
                                                                {formatDate(checkInDate)} (From 2:00 PM)
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-muted-foreground">Check-Out</p>
                                                            <p className="font-semibold text-foreground">
                                                                {formatDate(checkOutDate)} (Until 12:00 PM)
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-muted-foreground">Stay Length</p>
                                                            <p className="font-semibold text-foreground">
                                                                {nights} night{nights === 1 ? '' : 's'}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-muted-foreground">Guests</p>
                                                            <p className="font-semibold text-foreground">
                                                                {adultsCount} Adult{adultsCount === 1 ? '' : 's'}{childrenCount > 0 ? `, ${childrenCount} Children` : ''}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Primary Guest Card */}
                                                <div className="rounded-xl border border-border bg-muted/30 p-4.5 space-y-2 text-xs">
                                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8A96B]">
                                                        Primary Guest Information
                                                    </span>
                                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                                        <div>
                                                            <p className="text-muted-foreground">Full Name</p>
                                                            <p className="font-semibold text-foreground">{firstName} {lastName}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-muted-foreground">Email</p>
                                                            <p className="font-semibold text-foreground truncate">{email || 'Not provided'}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-muted-foreground">Phone</p>
                                                            <p className="font-semibold text-foreground">{phone || 'Not provided'}</p>
                                                        </div>
                                                        {idType && (
                                                            <div>
                                                                <p className="text-muted-foreground">Identification</p>
                                                                <p className="font-semibold text-foreground">{labelize(idType)}: {idNumber || 'On file'}</p>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {specialRequests && (
                                                        <div className="pt-2 border-t border-border">
                                                            <p className="text-muted-foreground">Special Requests:</p>
                                                            <p className="italic text-foreground mt-0.5">{specialRequests}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Financial Ledger & Guarantee Notice */}
                                            <div className="lg:col-span-5 space-y-4">
                                                <div className="rounded-xl border border-[#C8A96B]/40 bg-card p-5 shadow-xs space-y-4">
                                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8A96B]">
                                                        Price & Folio Ledger
                                                    </span>

                                                    <div className="space-y-2 text-xs">
                                                        <div className="flex justify-between">
                                                            <span className="text-muted-foreground">
                                                                {formatCurrency(Number(selectedRoom?.price_per_night ?? 0))} × {nights} nights
                                                            </span>
                                                            <span className="font-medium text-foreground">
                                                                {formatCurrency(total)}
                                                            </span>
                                                        </div>
                                                        <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                                                            <span>12% VAT & 10% Service Charge</span>
                                                            <span>Included in Net</span>
                                                        </div>
                                                    </div>

                                                    <div className="border-t border-[#C8A96B]/30 pt-3">
                                                        <p className="text-[10px] uppercase font-semibold text-muted-foreground">Total Stay Charges</p>
                                                        <p className="font-serif text-3xl font-bold text-foreground mt-1">
                                                            {formatCurrency(total)}
                                                        </p>
                                                        <p className="text-[11px] text-muted-foreground mt-1">
                                                            Official grand total for Room {selectedRoom?.room_number}.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="rounded-xl border border-border bg-muted/40 p-4 text-[11px] text-muted-foreground space-y-1.5">
                                                    <p className="font-semibold text-foreground flex items-center gap-1.5">
                                                        <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                                                        Grandview Hospitality Guarantee
                                                    </p>
                                                    <p>
                                                        No automatic charges are made at this step. You will choose your preferred settlement method on the next screen.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Bottom Action Bar */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setCurrentStep(2)}
                                                className="cursor-pointer"
                                            >
                                                <ArrowLeft className="mr-1.5 size-4" />
                                                Back to Stay Details
                                            </Button>

                                            <Button
                                                type="button"
                                                variant="gold"
                                                onClick={handleProceedToPayment}
                                                className="cursor-pointer font-semibold shadow-xs"
                                            >
                                                Continue to Payment
                                                <ArrowRight className="ml-1.5 size-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </section>
                            )}

                            {/* ═══════════════════════════════════════════════════ */}
                            {/* STEP 4: PAYMENT & SETTLEMENT                       */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {currentStep === 4 && (
                                <section aria-labelledby="step-4-heading" className="space-y-6">
                                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6 space-y-6">
                                        <div>
                                            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
                                                Step 4 · Payment & Confirmation
                                            </span>
                                            <h2 id="step-4-heading" className="font-serif text-2xl text-foreground">
                                                Select Your Settlement Method
                                            </h2>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Choose how you wish to settle your stay. Bank transfers and e-wallets are verified by the cashier desk.
                                            </p>
                                        </div>

                                        {/* Method Selection */}
                                        <div className="space-y-4">
                                            <div className="grid gap-1.5 sm:max-w-md">
                                                <Label htmlFor="method_select" className="text-xs font-semibold text-foreground">
                                                    Payment Settlement Method <span className="text-red-500">*</span>
                                                </Label>
                                                <select
                                                    id="method_select"
                                                    required
                                                    value={selectedPaymentMethod}
                                                    onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                                                    className="hms-select border-input bg-background text-foreground text-xs"
                                                >
                                                    <option value="">Choose an approved method...</option>
                                                    {paymentMethods.map((method) => (
                                                        <option key={method} value={method}>
                                                            {labelize(method)}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.payment_method} />
                                            </div>

                                            {/* Dynamic payment instructions */}
                                            {selectedPaymentMethod === 'bank_transfer' && (
                                                <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs space-y-3">
                                                    <div className="flex items-center justify-between border-b border-border pb-2">
                                                        <span className="font-semibold text-foreground">Grandview BDO Bank Details</span>
                                                        <span className="font-mono text-[11px] text-[#C8A96B] font-bold">Acct: 0012-3456-7890</span>
                                                    </div>
                                                    <p className="text-muted-foreground">
                                                        Please transfer <strong className="text-foreground">{formatCurrency(total)}</strong> to our account and enter the bank confirmation / trace reference number below.
                                                    </p>
                                                    <div className="grid gap-1.5">
                                                        <Label htmlFor="bank_ref" className="text-[10px] font-semibold uppercase tracking-wider text-foreground">
                                                            Bank Reference / Transaction Number <span className="text-red-500">*</span>
                                                        </Label>
                                                        <Input
                                                            id="bank_ref"
                                                            type="text"
                                                            required
                                                            placeholder="e.g. BDO-TRX-9821473"
                                                            value={referenceNumber}
                                                            onChange={(e) => setReferenceNumber(e.target.value)}
                                                            className="border-input bg-background text-foreground font-mono text-xs"
                                                        />
                                                        <InputError message={errors.reference_number} />
                                                    </div>
                                                </div>
                                            )}

                                            {selectedPaymentMethod === 'gcash' && (
                                                <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs space-y-3">
                                                    <div className="flex items-center justify-between border-b border-border pb-2">
                                                        <span className="font-semibold text-foreground">Grandview GCash Merchant Number</span>
                                                        <span className="font-mono text-[11px] text-[#C8A96B] font-bold">0917-123-4567</span>
                                                    </div>
                                                    <p className="text-muted-foreground">
                                                        Send <strong className="text-foreground">{formatCurrency(total)}</strong> to Grandview Hotel & Suites and enter the 13-digit GCash Reference Number below.
                                                    </p>
                                                    <div className="grid gap-1.5">
                                                        <Label htmlFor="gcash_ref" className="text-[10px] font-semibold uppercase tracking-wider text-foreground">
                                                            GCash Reference Number <span className="text-red-500">*</span>
                                                        </Label>
                                                        <Input
                                                            id="gcash_ref"
                                                            type="text"
                                                            required
                                                            placeholder="e.g. 1002 9845 2819"
                                                            value={referenceNumber}
                                                            onChange={(e) => setReferenceNumber(e.target.value)}
                                                            className="border-input bg-background text-foreground font-mono text-xs"
                                                        />
                                                        <InputError message={errors.reference_number} />
                                                    </div>
                                                </div>
                                            )}

                                            {selectedPaymentMethod === 'credit_card' && (
                                                <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs space-y-3">
                                                    <p className="text-muted-foreground">
                                                        Your room will be held immediately. You may swipe or tap your card at the Front Desk terminal upon arrival.
                                                    </p>
                                                    <div className="grid gap-1.5">
                                                        <Label htmlFor="card_note" className="text-[10px] font-semibold uppercase tracking-wider text-foreground">
                                                            Card Ending / Authorization Notes (Optional)
                                                        </Label>
                                                        <Input
                                                            id="card_note"
                                                            type="text"
                                                            placeholder="e.g. Visa ending 4129"
                                                            value={referenceNumber}
                                                            onChange={(e) => setReferenceNumber(e.target.value)}
                                                            className="border-input bg-background text-foreground font-mono text-xs"
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {selectedPaymentMethod === 'cash' && (
                                                <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs">
                                                    <p className="text-muted-foreground">
                                                        <strong>Cash Settlement:</strong> Your room is immediately held on reserved status. Full payment is settled in cash at the Grandview Front Desk cashier upon check-in.
                                                    </p>
                                                </div>
                                            )}

                                            {selectedPaymentMethod && (
                                                <div className="grid gap-1.5 sm:max-w-md pt-1">
                                                    <Label htmlFor="payment_remarks" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                        Payment Remarks / Notes (Optional)
                                                    </Label>
                                                    <Input
                                                        id="payment_remarks"
                                                        type="text"
                                                        placeholder="e.g. Sent via BDO mobile app"
                                                        value={paymentNotes}
                                                        onChange={(e) => setPaymentNotes(e.target.value)}
                                                        className="border-input bg-background text-foreground text-xs"
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        {/* Total Summary Callout */}
                                        <div className="rounded-xl border border-[#C8A96B]/30 bg-muted/40 p-4.5 flex items-center justify-between">
                                            <div>
                                                <p className="text-[10px] uppercase font-semibold text-muted-foreground">Amount to Settle</p>
                                                <p className="font-serif text-2xl font-bold text-foreground">
                                                    {formatCurrency(total)}
                                                </p>
                                            </div>
                                            <span className="text-xs text-muted-foreground">
                                                {nights} night{nights === 1 ? '' : 's'} · Net rate
                                            </span>
                                        </div>

                                        {/* Bottom Action Bar */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setCurrentStep(3)}
                                                disabled={processing}
                                                className="cursor-pointer"
                                            >
                                                <ArrowLeft className="mr-1.5 size-4" />
                                                Back to Review
                                            </Button>

                                            <Button
                                                type="submit"
                                                variant="gold"
                                                size="lg"
                                                loading={processing}
                                                loadingText="Confirming reservation..."
                                                disabled={processing || !selectedPaymentMethod || !roomId || nights < 1}
                                                className="cursor-pointer font-semibold shadow-xs"
                                            >
                                                <CheckCircle2 className="mr-1.5 size-4" />
                                                Confirm & Submit Reservation
                                            </Button>
                                        </div>
                                    </div>
                                </section>
                            )}
                        </>
                    )}
                </Form>
            </PageShell>
        </>
    );
}

CustomerBooking.layout = {
    breadcrumbs: [{ title: 'Book a Room', href: CustomerBookingController.create() }],
};
