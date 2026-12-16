# VISHAL PHYSIOTHERAPY CLINIC — Setup & Deployment Guide

This package contains the existing clinic website source (React/Vite frontend + Express/Mongoose API + Vercel serverless API). The public website design and existing pages have been preserved.

## Important: why the live forms can show “clinic service temporarily unavailable”

The backend only accepts contact and appointment submissions after MongoDB connects. In the uploaded project, `server/.env` used a local MongoDB address (`127.0.0.1`). A Vercel cloud function cannot connect to the MongoDB running on your personal laptop. Production must have a MongoDB Atlas URI configured in Vercel's **Production** Environment Variables.

This package intentionally does NOT include `server/.env`, passwords, Google App Passwords, `.git`, `.vercel`, local MongoDB data, or `node_modules`. Never upload real secrets into GitHub or share them in screenshots.

## A. Open the project on Windows

1. Extract this ZIP.
2. Open the extracted `VISHAL-PHYSIOTHERAPY-CLINIC-PACKAGE` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run `npm install` from the project root.
5. Run `npm run typecheck`.
6. Run `npm run build`.

Do not copy `node_modules` from another computer. Install dependencies on your Windows laptop with `npm install`.

## B. Configure MongoDB Atlas locally (optional for local testing)

1. In VS Code Explorer, copy `server/.env.example` and name the copy `server/.env` (ensure it is not saved as `.env.txt`).
2. Replace the example `MONGODB_URI` with your real Atlas connection URI.
3. In Atlas, create/confirm a database user and its password.
4. In Atlas → Security → Network Access, allow the IP address of the computer running the local backend. For a deployed Vercel function, your laptop IP is not the function's outbound IP.
5. Never put the MongoDB URI in a `VITE_` variable or frontend source.

## C. Configure Vercel Production Environment Variables

1. Open https://vercel.com/dashboard.
2. Open the existing `vishal-physio-clinic` project.
3. Settings → Environment Variables.
4. Add or verify these variables for **Production**:

| Key | Value |
|---|---|
| `MONGODB_URI` | Full MongoDB Atlas URI, with database path `vishal-physiotherapy` |
| `CLINIC_EMAIL` | `vishalphysioclinic@gmail.com` |
| `CLIENT_ORIGIN` | `https://vishal-physiotherapy-clinic.vercel.app` |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` |
| `SMTP_USER` | `vishalphysioclinic@gmail.com` |
| `SMTP_PASS` | A NEW Google App Password (not the normal Gmail password) |
| `MAIL_FROM` | `Vishal Physiotherapy Clinic <vishalphysioclinic@gmail.com>` |

`TRUST_PROXY_HOPS` defaults to `1` on Vercel when omitted. Do not add MongoDB or SMTP secrets as `VITE_*` variables. Do not paste secrets into chat or screenshots.

The Atlas URI format is:

`mongodb+srv://<username>:<password>@<cluster-url>/<database>?retryWrites=true&w=majority`

Replace the username, password and cluster host with your own Atlas values. URL-encode special characters in the database password. Never use the example string literally.

### Atlas Network Access note

The Atlas IP Access List must permit connections from the deployed Vercel function. A rule for your home/laptop IP alone does not automatically permit Vercel. Prefer a supported static outbound IP/secure networking option if available for your Vercel plan. A broad `0.0.0.0/0` rule permits all IPv4 addresses and should only be a temporary testing workaround, not the preferred production security setting. Use a strong unique database password and rotate any password that has been exposed.

## D. Gmail security

1. Enable Google 2-Step Verification for `vishalphysioclinic@gmail.com`.
2. Create a new Google App Password for this website.
3. Put it only in Vercel's server-side `SMTP_PASS` Production variable and local `server/.env` if needed.
4. If an App Password was previously included in a shared ZIP or source archive, revoke it and create a new one.

The backend saves contact/appointment submissions in MongoDB before attempting email delivery. Email delivery can still fail independently; check Vercel Function Logs and the stored email status. An accepted email request does not guarantee inbox delivery.

## E. Redeploy after changing variables

1. Save all Vercel Environment Variables.
2. Open Deployments.
3. Redeploy the latest Production deployment so the function receives the new values.
4. Open `https://vishal-physiotherapy-clinic.vercel.app/api/health`.
5. Expected healthy response: `{"status":"ok","database":"connected"}`.
6. If it returns `degraded` / HTTP 503, check Vercel → Logs for the database connection failure and verify the Atlas URI, database user password, and Atlas Network Access.
7. Only after health reports connected, submit one real test contact enquiry and one test appointment. Avoid repeated test submissions.

## F. Email behavior

- Contact enquiries are sent to `vishalphysioclinic@gmail.com`.
- Appointment notifications are sent to the clinic email.
- Patient acknowledgement is sent to the email address entered by the patient.
- Appointment requests remain pending until the clinic confirms them.
- The clinic notification is not guaranteed until the provider accepts the message; check email status/logs.

## G. Existing project commands

From the project root:

- `npm install` — install dependencies
- `npm run dev` — start local API and frontend
- `npm run typecheck` — TypeScript checks
- `npm test` — backend tests
- `npm run build` — production build

Public website URL: https://vishal-physiotherapy-clinic.vercel.app
Clinic email: vishalphysioclinic@gmail.com
