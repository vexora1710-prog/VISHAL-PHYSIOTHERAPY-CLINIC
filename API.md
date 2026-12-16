# Clinic API

Base URL: `http://localhost:4000/api` (configure the production URL separately). JSON request and response bodies are used unless noted. Public endpoints share a general rate limit; contact and appointment submissions have separate per-IP limits. In production, set `TRUST_PROXY_HOPS` to the exact number of controlled reverse proxies between clients and the API; do not trust arbitrary forwarded headers.

## Vercel deployment

The root `vercel.json` builds the Vite website and routes `/api/*` to the serverless Express function in `api/[...path].ts`. Configure the server environment variables in the Vercel project settings before redeploying: `MONGODB_URI`, `TRUST_PROXY_HOPS=1`, `CLIENT_ORIGIN=https://vishal-physiotherapy-clinic.vercel.app`, `CLINIC_EMAIL=vishalphysioclinic@gmail.com`, and one complete email provider (`SMTP_USER` + `SMTP_PASS` for Gmail SMTP, or `RESEND_API_KEY` + `VERIFIED_SENDER_EMAIL` for Resend). The clinic's Vercel origin is allowed explicitly; `CLIENT_ORIGIN` can contain additional comma-separated origins when needed. Vercel secrets are separate from local `.env` files; forms will not send email until those production values are set. Keep provider credentials out of `VITE_*` variables.

## Health

### `GET /health`

Returns `{ "status": "ok", "database": "connected" }` when the service and database are accepting requests. If the database is unreachable it responds within a few seconds with HTTP 503 and `{ "status": "degraded", "database": "unavailable" }` instead of hanging.

## Appointments

### `GET /appointments/slots?date=YYYY-MM-DD`

Returns the configured available clinic slots. Past dates and already elapsed slots for the Asia/Kolkata clinic time zone are unavailable.

```json
{
  "date": "2030-01-15",
  "slots": [
    { "time": "09:00", "available": true },
    { "time": "10:00", "available": false }
  ]
}
```

Each slot is one hour. Appointments begin every hour from 09:00 AM through 08:00 PM, with the final slot ending at 09:00 PM. The API `time` value is the slot start time (for example, `09:00` is 09:00–10:00 AM). Change `clinicSlots` in `server/src/routes.ts` if clinic hours change.

### `POST /appointments`

Creates an appointment request. Required fields: `name` (2–100 chars), `email`, `phone` (7–20 permitted phone characters), `age` (1–120), `gender`, `date` (non-past ISO date), `treatment` (one of the twelve listed services), `healthConcern` (5–1000 chars), and `consent: true`. Optional `time` must be a configured slot start time when supplied; the clinic website does not request a time and the clinic confirms it later. Optional `notes` is limited to 1000 characters. The website sends an `Idempotency-Key` UUID header so retries of the same request do not create another booking.

```json
{
  "name": "Example Patient",
  "email": "patient@example.net",
  "phone": "+91 00000 00000",
  "age": 35,
  "gender": "Female",
  "date": "2030-01-15",
  "treatment": "Spine Care",
  "healthConcern": "Back discomfort",
  "consent": true,
  "notes": ""
}
```

Returns HTTP 201 with a booking reference as soon as the appointment request is saved (`pending`), plus `clinicEmailSent` and `patientAcknowledgementSent` flags. The clinic notice goes only to `CLINIC_EMAIL`, uses the patient's address as `Reply-To`, and includes a formatted HTML and plain-text summary. The patient acknowledgement states: "Your appointment request has been received. The clinic will contact you to confirm your appointment. This is not a confirmed appointment." Requests remain `pending` for the clinic to follow up. When a time is supplied, a MongoDB unique partial index on active `(date, time)` slots prevents simultaneous duplicate bookings (HTTP 409 for a collision); date-only requests are not constrained to one request per date. Cancelled requests release their slot. Appointment data is persisted **before** any email is attempted, and the two notification emails (clinic notice, patient acknowledgement) are then attempted in parallel with bounded provider timeouts; each email's delivery is tracked on the record (`emailSentAt` for the clinic notice, `patientAckSentAt` for the acknowledgement, plus the last `emailErrorCode`). If email delivery fails or no provider is configured, the saved appointment is kept, the failure is recorded, and the response makes the notification state explicit. The client preserves the submission key and form data so submitting again retries only missing emails without creating a duplicate appointment. Provider requests also use the website submission key for email idempotency, and all provider calls have bounded timeouts so a slow provider cannot hang the request.

## Contact

### `POST /contact`

Body: `{ "name": "...", "email": "...", "message": "..." }` (an optional `phone` is accepted and included in the notification when provided). Name 2–100 characters (without control characters), valid email and message 5–2000 characters. The website sends an `Idempotency-Key` UUID header so retries of the same request do not send duplicate notices. Each enquiry is saved with a generated `enquiryId` (returned in the response) and its email attempt status, then a notice is sent only to `CLINIC_EMAIL` with subject `New Contact Enquiry – Vishal Physiotherapy Clinic` and the visitor's address as `Reply-To`; the API responds HTTP 202 as soon as the enquiry is saved, with an `emailSent` flag. If no provider is configured or delivery fails, the saved enquiry is kept as `failed` with an `emailErrorCode`; the client explains that it was saved but the notification failed and lets the visitor safely retry with the same submission key. The email embeds the clinic logo inline. Contact and appointment forms each allow five successful submissions per client IP per 15 minutes and include a hidden honeypot field; failed requests do not consume those form limits. A 429 response includes a `Retry-After` header and `retryAfterSeconds` body field.

## Common errors

Errors use `{ "message": "..." }`. Invalid data returns 400, blocked origins 403, not found 404, slot conflicts 409, throttled requests 429, unconfigured email or delivery failures 503, and an unreachable database 503 (with `Retry-After`). Unexpected errors return a generic 500 response; implementation details are not sent to clients. Database connections use an 8-second server-selection timeout so production failures surface as a fast 503 instead of a platform gateway timeout.

## Email configuration

The API reads `CLINIC_EMAIL` (must be `vishalphysioclinic@gmail.com`) plus ONE complete provider from the server environment: (A) `RESEND_API_KEY` + `VERIFIED_SENDER_EMAIL` on a domain verified in Resend (used first when complete), or (B) Gmail SMTP via Nodemailer — `SMTP_HOST` (default `smtp.gmail.com`), `SMTP_PORT` (default `587`), `SMTP_SECURE` (default `false`), `SMTP_USER`, `SMTP_PASS` (Google App Password, spaces ignored), optional `MAIL_FROM`. `GMAIL_USER`/`GMAIL_APP_PASSWORD` are accepted as aliases for `SMTP_USER`/`SMTP_PASS`. Do not expose any provider credential in the client or a `VITE_*` setting. A provider's successful response means it accepted the message for processing; inbox placement remains subject to the provider and recipient mail systems. Appointment notices use the subject `NEW APPOINTMENT REQUEST – [Patient Name]`; contact notices use `New Contact Enquiry – Vishal Physiotherapy Clinic` and include the generated enquiry ID; patient acknowledgements use `Appointment Request Received – Vishal Physiotherapy Clinic`.

When email configuration is incomplete, startup and form request logs list only the missing variable names. Provider rejection logs include the HTTP status and a safe category (authentication, unverified sender domain, invalid recipient, rate limiting, or other rejection); they never include the API key, provider response text, or submitted form data. Client responses remain generic.

## Data and startup

MongoDB collections are managed through Mongoose models in `server/src/models/`. Startup creates the appointment and contact-submission indexes before opening the HTTP listener. Configure `MONGODB_URI`. The public API has no staff authentication or administration endpoints; existing database records and collections are not deleted.
