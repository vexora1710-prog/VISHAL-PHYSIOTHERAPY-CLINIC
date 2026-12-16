# Integration hand-off

## Backend
- Project: `server/`
- Run: `npm run dev -w server` from workspace root; default port `4000`
- Build/typecheck: `npm run build -w server` / `npm run typecheck -w server`
- Health: `GET /api/health`

## Frontend
- Project: `client/`
- Dev/build: `npm run dev -w client`; `npm --prefix client run build`
- API seam: `client/src/api.ts` (configured by `VITE_API_BASE_URL`)
- Existing frontend calls already target backend endpoints; no mock client or mock datasets are present.
- Replaceable images: `client/src/data.ts` and hero image in `client/src/App.tsx`; these are illustrative Unsplash stock assets, not clinic photos.
- No local duplicate shared type package; API response types are in `client/src/api.ts`.

## API route inventory
- `GET /api/health`
- `GET /api/appointments/slots`
- `POST /api/appointments`
- `POST /api/contact`

## Database
- MongoDB/Mongoose; connection env: `MONGODB_URI`
- Models/indexes: `server/src/models/Appointment.ts`, `ContactSubmission.ts`
- MongoDB schema migration framework/directory: not configured or applicable to this Mongo-backed scaffold. Mongoose creates indexes at startup.
- No seed data or staff authentication. Existing database records are retained.

## Services
- Essential: clinic React frontend; Express API; MongoDB persistence; Resend email notifications (requires deployment configuration).
- Enhancement: object/blob storage for locally managed gallery assets (not implemented; current images are replaceable public stock image URLs).
