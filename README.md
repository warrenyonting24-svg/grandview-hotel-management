# Grandview Hotel & Suites — Hotel Booking & Reservation Management System

A full-stack Hotel Booking and Reservation Management System built with **Laravel 13**, **Inertia.js v3**, **React 19 + TypeScript**, **Tailwind CSS**, and **MySQL**.

## Key Features

- **Public Hotel Website:** Landing page, Rooms & Suites catalog, room type details, real-time date availability search, About, and Contact inquiry form.
- **Customer Booking Portal:** Account registration & OTP email verification, online room reservation, payment submission with proof upload, booking status tracking, payment receipts, and eligible reservation cancellation.
- **Reservation & Payment Administration:** Operations dashboard, reservation lifecycle management (`Pending`, `Confirmed`, `Completed`, `Cancelled`), 14-day room availability calendar, payment recording & verification workflow, refunds, and booking/revenue reports.
- **Room & System Management:** Room inventory management, Room Types & Amenities with photo galleries, customer profile management, activity audit logs, staff management, and system settings.
- **Automated Booking Jobs:** Hourly expiration of unpaid pending holds (`bookings:expire-holds`) and daily completion of past confirmed stays (`bookings:complete-stays`).

## User Roles (Three-Role Architecture)

1. **Administrator (`administrator`)** — Full administrative access: rooms, room types, amenities, reservations, customers, payment verification & refunds, financial reports, staff accounts, role permissions, activity logs, and system settings.
2. **Reservation Staff (`reservation_staff`)** — Operational booking access: manage reservations, check room availability, manage customer records, record and verify payments, and view operational reports.
3. **Customer (`customer`)** — Self-service guest portal: browse rooms, check availability, create bookings, submit payment proofs, view booking status/history/receipts, and cancel eligible reservations.

---

## Requirements

- **PHP** 8.4+ (with `pdo_mysql`, `mbstring`, `bcmath`, `gd` / `fileinfo`, `openssl`)
- **Composer** 2.x
- **Node.js** 20+ & **npm** 10+
- **MySQL** 8.0+
- *(Optional)* **Laravel Herd** for local HTTPS hosting (`https://hotel-management.test`)

---

## Installation & Local Setup

### 1. Clone the Repository
```bash
git clone https://github.com/warrenyonting24-svg/grandview-hotel-management.git
cd grandview-hotel-management
```

### 2. Install Backend & Frontend Dependencies
```bash
composer install
npm install
```

### 3. Configure Environment
Copy `.env.example` to `.env` and generate an application key:
```bash
cp .env.example .env
php artisan key:generate
```

Update `.env` with your local MySQL credentials:
```env
APP_URL=http://localhost:8000 # or https://hotel-management.test with Laravel Herd

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=hotel_management
DB_USERNAME=root
DB_PASSWORD=
```

*(Optional)* Configure mail settings (`MAIL_MAILER=log` for local testing without an external SMTP/Resend key).

### 4. Create the Database & Run Migrations
Create an empty MySQL database named `hotel_management`, then run:
```bash
php artisan migrate
php artisan db:seed --class=RolesAndPermissionsSeeder
php artisan storage:link
```

### 5. Create an Administrator Account or Seed Demo Data (Local Only)
- **Create a fresh Administrator account:**
  ```bash
  php artisan hotel:create-owner
  ```
- **Or seed local demo data** (non-production only; optionally set `DEMO_USER_PASSWORD` in `.env`):
  ```bash
  php artisan demo:reset --force
  ```

### 6. Build & Run the Application
Generate Wayfinder routes and build frontend assets:
```bash
php artisan wayfinder:generate --with-form --no-interaction
npm run build
```

For local development with hot reload:
```bash
npm run dev
```
If not using Laravel Herd, start the Laravel server in a separate terminal:
```bash
php artisan serve
```

---

## Running Tests & Quality Checks

```bash
# Run full Pest test suite
php artisan test --compact

# TypeScript type checking
npm run types:check

# Production frontend build
npm run build
```
