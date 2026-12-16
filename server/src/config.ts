import dotenv from 'dotenv';
import { resolve } from 'node:path';
import { z } from 'zod';

dotenv.config({ path: resolve(__dirname, '../.env') });

// Accept GMAIL_* aliases for the SMTP settings (same values, shorter names).
if (!process.env.SMTP_USER && process.env.GMAIL_USER) process.env.SMTP_USER = process.env.GMAIL_USER;
if (!process.env.SMTP_PASS && (process.env.GMAIL_APP_PASSWORD || process.env.GMAIL_PASS)) {
  process.env.SMTP_PASS = process.env.GMAIL_APP_PASSWORD || process.env.GMAIL_PASS;
}
if (!process.env.SMTP_HOST && process.env.GMAIL_HOST) process.env.SMTP_HOST = process.env.GMAIL_HOST;

const clinicRecipient = 'vishalphysioclinic@gmail.com';

const optionalEmail = z.string().trim()
  .transform((value) => (value ? value.toLowerCase() : undefined))
  .pipe(z.string().email().optional());
const isVercelDeployment = process.env.VERCEL === '1';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5174'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/vishal-physiotherapy'),
  // Provider A: Resend (needs RESEND_API_KEY + an address on a domain verified in Resend).
  RESEND_API_KEY: z.string().trim().transform((value) => value || undefined).optional(),
  CLINIC_EMAIL: z.string().trim().email().transform((value) => value.toLowerCase()).default(clinicRecipient)
    .refine((value) => value === clinicRecipient, `CLINIC_EMAIL must be ${clinicRecipient}.`),
  VERIFIED_SENDER_EMAIL: z.string().trim().email().or(z.literal('')).transform((value) => value || undefined).optional(),
  // Provider B: Gmail SMTP via Nodemailer (needs a Google App Password; no domain needed).
  SMTP_HOST: z.string().trim().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.union([z.boolean(), z.string()]).transform((value) => value === true || value === 'true' || value === '1').default(false),
  SMTP_USER: optionalEmail.optional(),
  SMTP_PASS: z.string().trim().transform((value) => value.replace(/\s+/g, '') || undefined).optional(),
  MAIL_FROM: z.string().trim().transform((value) => value || undefined)
    .refine((value) => !value || value.includes('@'), 'MAIL_FROM must be an email address or "Name <email>".').optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(isVercelDeployment ? 1 : 0),
});

export const config = schema.parse(process.env);
if (config.NODE_ENV === 'production' && process.env.TRUST_PROXY_HOPS === undefined && !isVercelDeployment) {
  throw new Error('TRUST_PROXY_HOPS must be set to the exact number of trusted reverse proxies in production.');
}
export const allowedOrigins = config.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
allowedOrigins.push('https://vishal-physiotherapy-clinic.vercel.app');

export function resendConfigured(): boolean {
  return Boolean(config.RESEND_API_KEY && config.CLINIC_EMAIL && config.VERIFIED_SENDER_EMAIL);
}

export function smtpConfigured(): boolean {
  return Boolean(config.SMTP_USER && config.SMTP_PASS);
}

export function emailConfigured(): boolean {
  return resendConfigured() || smtpConfigured();
}

export function emailProvider(): 'resend' | 'gmail-smtp' | null {
  if (resendConfigured()) return 'resend';
  if (smtpConfigured()) return 'gmail-smtp';
  return null;
}

export function missingEmailConfiguration(): string[] {
  if (emailConfigured()) return [];
  const missing: string[] = [];
  if (!config.RESEND_API_KEY) missing.push('RESEND_API_KEY');
  if (!config.VERIFIED_SENDER_EMAIL) missing.push('VERIFIED_SENDER_EMAIL');
  if (!config.SMTP_USER) missing.push('SMTP_USER');
  if (!config.SMTP_PASS) missing.push('SMTP_PASS');
  return missing;
}
