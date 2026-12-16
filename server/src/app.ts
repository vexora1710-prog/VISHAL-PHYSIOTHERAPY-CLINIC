import { resolve } from 'node:path';
import express, { ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { config, allowedOrigins, emailConfigured, emailProvider, missingEmailConfiguration } from './config.js';
import { Appointment } from './models/Appointment.js';
import { ContactSubmission } from './models/ContactSubmission.js';
import { formRateLimit } from './middleware/formRateLimit.js';
import { serveFrontend } from './frontend.js';
import { router } from './routes.js';

export const app = express();

// Reuse the connection promise across warm serverless invocations even if
// the module is reloaded; reset it on failure so the next request retries.
type DatabaseCache = { promise?: Promise<void> };
const databaseCache: DatabaseCache = (globalThis as { __clinicDbCache?: DatabaseCache }).__clinicDbCache ??= {};

if (!emailConfigured()) {
  console.warn('Email delivery is not configured; form submissions will return HTTP 503.', {
    missingVariables: missingEmailConfiguration(),
  });
} else {
  console.info(`Email delivery configured via provider: ${emailProvider()}.`);
}

if (config.TRUST_PROXY_HOPS > 0) app.set('trust proxy', config.TRUST_PROXY_HOPS);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || (config.NODE_ENV === 'development' && /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Idempotency-Key'],
}));
app.use(express.json({ limit: '20kb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
if (/127\.0\.0\.1|localhost/.test(config.MONGODB_URI) && (config.NODE_ENV === 'production' || process.env.VERCEL === '1')) {
  console.warn('MONGODB_URI is not set to a hosted database for production; database requests will fail until it is configured.');
}

// Health must answer quickly even when the database is unreachable, so it is
// registered before the database gate below and never waits for a connection.
app.get('/api/health', async (_req, res) => {
  let database: 'connected' | 'unavailable' = mongoose.connection.readyState === 1 ? 'connected' : 'unavailable';
  if (database === 'unavailable') {
    try {
      await Promise.race([
        connectToDatabase(),
        new Promise((_resolve, reject) => setTimeout(() => reject(new Error('health database timeout')), 3000)),
      ]);
      database = mongoose.connection.readyState === 1 ? 'connected' : 'unavailable';
    } catch {
      database = 'unavailable';
    }
  }
  res.status(database === 'connected' ? 200 : 503).json({
    status: database === 'connected' ? 'ok' : 'degraded',
    database,
  });
});
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again later.' },
}));
app.use('/api', async (_req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    console.error('Database connection failed', error instanceof Error ? error.name : 'unknown error');
    res.setHeader('Retry-After', '5');
    res.status(503).json({ message: 'The clinic service is temporarily unavailable. Please try again later or contact the clinic by phone.' });
  }
});
app.post('/api/contact', formRateLimit('contact form'));
app.post('/api/appointments', formRateLimit('appointment form'));
app.use('/api', router);

if (config.NODE_ENV === 'production') {
  serveFrontend(app, resolve(__dirname, '../../client/dist'));
}

app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));
const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ message: 'Invalid JSON body.' });
    return;
  }
  if (error instanceof Error && error.message.includes('CORS')) {
    res.status(403).json({ message: 'Origin is not allowed.' });
    return;
  }
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    res.status(400).json({ message: 'Invalid request data.' });
    return;
  }
  console.error('Request failed', error instanceof Error ? error.message : 'unknown error');
  res.status(500).json({ message: 'An unexpected error occurred.' });
};
app.use(errorHandler);

async function collectionIndexes(collection: typeof Appointment.collection | typeof ContactSubmission.collection) {
  try {
    return await collection.indexes();
  } catch (error: unknown) {
    if (typeof error !== 'object' || error === null || !('code' in error) || Number(error.code) !== 26) throw error;
    return [];
  }
}

async function updateAppointmentIndexes(): Promise<void> {
  const [appointmentIndexes, contactIndexes] = await Promise.all([
    collectionIndexes(Appointment.collection),
    collectionIndexes(ContactSubmission.collection),
  ]);
  const slotIndex = appointmentIndexes.find((index) => index.name === 'unique_active_appointment_slot');
  const timeFilter = slotIndex?.partialFilterExpression?.time;
  if (slotIndex && (!timeFilter || typeof timeFilter !== 'object' || !('$type' in timeFilter) || timeFilter.$type !== 'string')) {
    await Appointment.collection.dropIndex('unique_active_appointment_slot');
  }
  const appointmentNames = new Set(appointmentIndexes.map((index) => index.name));
  const contactNames = new Set(contactIndexes.map((index) => index.name));
  const jobs: Array<Promise<unknown>> = [];
  if (!['unique_active_appointment_slot', 'submissionKey_1', 'bookingId_1'].every((name) => appointmentNames.has(name))) {
    jobs.push(Appointment.createIndexes());
  }
  if (!['key_1', 'createdAt_1', 'enquiryId_1'].every((name) => contactNames.has(name))) {
    jobs.push(ContactSubmission.createIndexes());
  }
  await Promise.all(jobs);
}

export function connectToDatabase(): Promise<void> {
  databaseCache.promise ??= mongoose.connect(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
    socketTimeoutMS: 10000,
    family: 4,
    bufferCommands: false,
    autoIndex: false,
  })
    .then(updateAppointmentIndexes)
    .catch((error: unknown) => {
      databaseCache.promise = undefined;
      throw error;
    });
  return databaseCache.promise;
}

export default app;
