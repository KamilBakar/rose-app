# rose-app
The ROSE App is a web application designed for KV6014 that supports community events, bookings, attendance tracking, and community leader referrals.
It provides a complete workflow from event creation → booking → attendance → reporting.

This repository contains the frontend, backend, and database schema for the project.

## Run the integrated prototype

For a fresh DBngin MySQL database, run the files in `database/` in numeric order in TablePlus (01 through 07). For an existing database with the first nurse update, run `06_staff_login_protection.sql` and `07_ROSE_multiple_nurses.sql` only. Both upgrades preserve current passwords, assignments and active lockouts and can be run again. An earlier deployment may have called the multiple-nurse script `06_ROSE_multiple_nurses.sql`.

Point `backend/config/database.php` at your local database. From the repository root run `php -S localhost:8000 -t backend/public`. In a second terminal, open `frontend`, run `npm ci` and `npm run dev`, and open the Vite address.

### EmailJS

- **Booking confirmation.** Copy `frontend/.env.example` to `frontend/.env.local` and enter the public service ID, public key and booking template ID. Set the template recipient to `{{to_email}}`. Template fields are `name`, `event_title`, `event_date`, `event_time`, `event_location`, `reference` and `status_message`. Restart Vite or rebuild after changing these settings. Booking is saved before email is attempted.
- **Notify customers.** Copy `backend/config/emailjs-reminders.example.php` to `backend/config/emailjs-reminders.php`. Enter the service ID, reminder template ID, public key and the private key if required by your EmailJS account. Enable non-browser API requests for the PHP sender. Address this template to the fixed team inbox. Use `event_title`, `event_date`, `start_time` and `location`. Only the manager can trigger the reminder. Keep private keys in PHP configuration.

### Transfer to Nuwebspace

1. From `frontend`, run `npm run build:nuwebspace` with your booking email settings. This prepares `dist-nuwebspace/public_html/rose` and `dist-nuwebspace/rose-private` for WinSCP.
2. In the existing Nuwebspace database import any outstanding migrations from 05 through 07 in order. The 01 and 02 files are for a new local database.
3. Upload the contents of both generated folders to their matching server folders, transferring the private PHP files and assets before `public_html/rose/index.html`. Keep the working hosted `public_html/rose/api/includes/database.php` and `rose-private/config/emailjs-reminders.php` in place. A new installation needs its own database config with the same array keys as the local example, and a filled private reminder config.
4. Open the hosted `/rose/` page, sign in and try a fictional booking, a two-nurse assignment and a reminder to the team inbox.
