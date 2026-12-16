# Vishal Physiotherapy Clinic

Responsive React + TypeScript + Vite website and Express + TypeScript + MongoDB API for a physiotherapy clinic in Thiruvarur. The project avoids invented practitioner credentials, contact details, reviews and clinic photographs. Confirmed clinic information should be configured before production.

## Requirements

- Node.js 20.19+ (or current Node.js LTS) and npm
- MongoDB 6+ locally or a MongoDB Atlas connection string
- A Resend API key with a verified sender domain, OR Gmail SMTP settings (`SMTP_USER` + a Google App Password)

## Local setup

1. Install workspace dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `server/.env` for a new local setup. If `server/.env` already exists, preserve its database and email settings. Set `MONGODB_URI` to your database connection string.
3. Configure ONE email provider in `server/.env`. Form notifications are sent only to `CLINIC_EMAIL=vishalphysioclinic@gmail.com`, with the submitter's address as `Reply-To`. Forms save requests first; if email is unavailable, the response explains that the notification failed and a safe retry is available:
   - **Option A — Gmail SMTP (no domain needed, recommended if you do not own a domain):** Open the Gmail address's Google Account → Security → enable **2-Step Verification** if it is off → search "App passwords" → create an app password named e.g. `Clinic website`. Copy the 16-character password (never your normal Gmail password) into `SMTP_PASS`, and set `SMTP_USER=vishalphysioclinic@gmail.com`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `MAIL_FROM=vishalphysioclinic@gmail.com`. Keep it server-side only; never commit `.env` or expose it in `VITE_*` variables.
   - **Option B — Resend (needs a domain you own):** Create a Resend account and an API key in the [Resend dashboard](https://resend.com/api-keys) as `RESEND_API_KEY`. Add a domain you control in the [Resend domains page](https://resend.com/domains), publish the DNS records Resend provides (including SPF/DKIM), and wait until it shows as verified. Set `VERIFIED_SENDER_EMAIL` to an address on that verified domain. A public Gmail address cannot be the Resend sender. (Resend's shared `onboarding@resend.dev` sender can only email the Resend account owner's own address, so it is only usable if the Resend account is created with `vishalphysioclinic@gmail.com`.)
   - If both are configured, Resend is used first; otherwise Gmail SMTP is used.
4. Copy `.env.example` to `client/.env.local`. The default `VITE_API_BASE_URL=/api` uses the Vite development proxy to reach the local API; if the API runs elsewhere, set its full base URL, for example `https://api.example.com/api`.
5. Start both applications:

   ```sh
   npm run dev
   ```

   The API listens on port 4000 by default and the public website is available at `http://localhost:5174`. To start an individual application use `npm run dev -w server` or `npm run dev -w client`.
6. Run checks and production builds:

   ```sh
   npm test
   npm run typecheck
   npm run build
   ```

The API waits for MongoDB and creates the appointment and contact-form indexes before listening. It does not initialize, expose, or manage staff accounts. Existing MongoDB data is not deleted. Keep all `.env` files out of source control. Contact and appointment notices are sent only to `vishalphysioclinic@gmail.com`; email credentials must be configured to deliver notifications. Appointment requests are saved before notification is sent; responses distinguish a saved request from email-delivery status, and safe retries do not create duplicate submissions.

For production, set `VITE_API_BASE_URL` to the public API base URL during the frontend build, or route `/api` from the website host to the API. Configure the API's `CLIENT_ORIGIN` to allow the exact website origin when using a separate API host. Set `NODE_ENV=production` and `TRUST_PROXY_HOPS` to the exact number of controlled reverse proxies in front of the API; on Vercel, the app defaults to one trusted proxy if this setting is omitted. Configure ONE complete email provider (`RESEND_API_KEY` + `VERIFIED_SENDER_EMAIL`, or the `SMTP_*` Gmail settings) plus `CLINIC_EMAIL` and `MONGODB_URI` as API-host secrets/environment variables; do not put server secrets in frontend build settings. **The local `server/.env` file is not deployed automatically — the same email variables must be added in the hosting provider's environment/secrets settings for the API service, and the API must be restarted/redeployed after adding them.** Contact and appointment emails embed the matching official logo from `server/assets/vishal-physiotherapy-clinic-logo.png` as an inline CID image. The API also requires a reachable MongoDB instance.

The existing deployment uses Vercel: `vercel.json` builds the frontend and routes `/api/*` to the serverless Express function. Set server secrets in the Vercel project's production environment and redeploy after changes; local `server/.env` values are not deployed. Set `VITE_API_BASE_URL` only when intentionally using a separate API origin.

## Features

- Responsive clinic pages, persistent light/dark theme, accessible navigation, treatment-filtered gallery with lightbox, service catalog, privacy and terms pages.
- Twelve general treatment-area descriptions; suitability must be determined by a clinician.
- Appointment and contact forms, server-side validation, preferred appointment dates, and clinic-confirmed times.
- Email notifications (Resend when configured, otherwise Gmail SMTP) for contact messages and appointment requests. Responses report saved submissions separately from notification delivery.
- SEO metadata, `robots.txt`, sitemap, favicon and Open Graph image. Replace the reserved `example.com` sitemap/canonical URL with the verified live domain before deployment.

## Clinic details and content

Clinic contact details are implemented as supplied: 8508753336, 8248935735, vishalphysioclinic@gmail.com, and Kamalalayam South Bank, Thiruvarur – 610001, Tamil Nadu, India. Gallery and hero images are illustrative stock photographs, not photographs of this clinic or its patients. The 12 locally stored Pexels gallery samples are in `client/public/gallery-assets/`; replace a sample only with an appropriately licensed clinic photograph at the same filename. Update the matching alt text in `client/src/data.ts` when replacing a sample. Genuine testimonials are not fabricated.

Treatment names and user-facing options must stay aligned between `client/src/data.ts` and `server/src/routes.ts`. Update both when changing the appointment service catalog.

## Security and operations

- Use HTTPS in production; restrict `CLIENT_ORIGIN` to the actual frontend origin(s).
- Store `RESEND_API_KEY` and other server secrets in a managed secret store; never add them to frontend code or `VITE_*` variables.
- `TRUST_PROXY_HOPS` defaults to `0` for local development. In production, set it to the exact number of trusted reverse proxies in front of the API (for example, `1` only when there is exactly one controlled proxy). Production startup fails if this is omitted. Do not expose the API directly while trusting proxy headers, or trust arbitrary client-provided forwarding headers.
- Contact and appointment requests each have their own limit of five successful submissions per client IP per 15 minutes. Failed requests do not consume those form limits; throttled responses include `Retry-After` and the remaining wait in seconds. The client preserves idempotency keys across retries, and contact keys are stored without message contents for 30 days.
- Set up database backups, monitoring and retention/deletion procedures before storing real patient data.
- Do not use the website for urgent or emergency care. Appointment submissions are requests, not confirmations.

See [API.md](./API.md) for endpoint details.
#   v i s h a l - p h y s i o - c l i n i c  
 #   v i s h a l - p h y s i o - c l i n i c  
 