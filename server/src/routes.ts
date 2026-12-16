import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Response, Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { emailConfigured, missingEmailConfiguration } from './config.js';
import { Appointment } from './models/Appointment.js';
import { ContactSubmission } from './models/ContactSubmission.js';
import { emailFailureCode, emailFailureDiagnostics, sendAppointmentAcknowledgement, sendAppointmentNotice, sendContactNotice } from './services/mailer.js';

export const router = Router();
export const clinicSlots = Array.from({ length: 12 }, (_, index) => `${String(index + 9).padStart(2, '0')}:00`);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const treatmentOptions = [
  'Neuro Rehabilitation', 'Post-Surgical Rehabilitation', 'Pain Clinic', 'Spine Care',
  'Cardio-Pulmonary Rehabilitation', 'Hand Rehabilitation',
  'Sports Injury Rehabilitation and Prehab', 'Geriatric Rehabilitation',
  "Women's Health", 'Musculoskeletal Rehabilitation', 'Pediatric Rehabilitation',
  'Respiratory Physiotherapy',
];

const appointmentInput = z.object({
  name: z.string().trim().min(2).max(100).regex(/^[^\u0000-\u001f\u007f]*$/, 'Name contains invalid characters.'),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  phone: z.string().trim().min(7).max(20).regex(/^[+()\d.\-\s]+$/, 'Enter a valid phone number.'),
  age: z.coerce.number().int().min(1).max(120),
  gender: z.enum(['Male', 'Female', 'Other', 'Prefer not to say']),
  date: z.string().regex(datePattern).refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Enter a valid date.'),
  time: z.string().refine((value) => clinicSlots.includes(value), 'Select an available time.').optional(),
  treatment: z.string().trim().refine((value) => treatmentOptions.includes(value), 'Select a listed treatment.'),
  healthConcern: z.string().trim().min(5).max(1000),
  notes: z.string().trim().max(1000).optional().default(''),
  consent: z.boolean().refine((value) => value, 'Consent is required.'),
  companyFax: z.string().max(0).optional(),
});
const contactInput = z.object({
  name: z.string().trim().min(2).max(100).regex(/^[^\u0000-\u001f\u007f]*$/, 'Name contains invalid characters.'),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(20).regex(/^[+()\d.\-\s]*$/, 'Enter a valid phone number.').optional(),
  message: z.string().trim().min(5).max(2000),
  companyFax: z.string().max(0).optional(),
});
const isPastDate = (date: string) => date < new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const safeError = (res: Response, message: string, status = 400) => res.status(status).json({ message });

router.get('/health', (_req, res) => res.json({ status: 'ok' }));

router.get('/appointments/slots', async (req, res, next) => {
  try {
    const date = String(req.query.date || '');
    if (!datePattern.test(date) || !appointmentInput.shape.date.safeParse(date).success) return safeError(res, 'A valid date is required.');
    if (isPastDate(date)) return safeError(res, 'Past dates are not available.');
    const booked = await Appointment.find({ date, status: { $in: ['pending', 'confirmed', 'completed'] } }).select('time -_id').lean();
    const unavailable = new Set(booked.map((item) => item.time));
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    if (date === today) {
      const localTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
      for (const slot of clinicSlots) if (slot <= localTime) unavailable.add(slot);
    }
    res.json({ date, slots: clinicSlots.map((time) => ({ time, available: !unavailable.has(time) })) });
  } catch (error) { next(error); }
});
router.post('/appointments', async (req, res, next) => {
  try {
    const rawSubmissionKey = req.get('Idempotency-Key');
    const keyResult = rawSubmissionKey ? z.uuid().safeParse(rawSubmissionKey) : null;
    if (keyResult && !keyResult.success) return safeError(res, 'Invalid submission key.');
    const submissionKey = keyResult?.success ? keyResult.data : undefined;
    const parsed = appointmentInput.safeParse(req.body);
    if (!parsed.success) return safeError(res, parsed.error.issues[0]?.message || 'Check the appointment details.');
    const data = parsed.data;
    if (data.companyFax) return safeError(res, 'Unable to submit this request.');
    if (mongoose.connection.readyState !== 1) {
      res.setHeader('Retry-After', '5');
      return safeError(res, 'The clinic service is temporarily unavailable. Please try again later or contact the clinic by phone.', 503);
    }
    const submissionHash = createHash('sha256').update(JSON.stringify({
      name: data.name, email: data.email, phone: data.phone, age: data.age, gender: data.gender,
      date: data.date, time: data.time, treatment: data.treatment, healthConcern: data.healthConcern,
      notes: data.notes, consent: data.consent,
    })).digest('hex');
    let appointment = submissionKey ? await Appointment.findOne({ submissionKey }) : null;
    if (appointment && appointment.submissionHash !== submissionHash) return safeError(res, 'This submission key was already used for different appointment details.', 409);
    if (appointment?.emailSentAt && appointment.patientAckSentAt) {
      res.locals.idempotentReplay = true;
      return res.status(201).json({
        message: 'Your appointment request has been submitted successfully! Our clinic will contact you soon.',
        bookingId: appointment.bookingId,
        clinicEmailSent: true,
        patientAcknowledgementSent: true,
      });
    }
    if (!appointment) {
      if (isPastDate(data.date)) return safeError(res, 'Past dates are not available.');
      if (data.time && data.date === new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())) {
        const localTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
        if (data.time <= localTime) return safeError(res, 'That appointment time has passed.');
      }
      appointment = await Appointment.create({
        ...data,
        ...(submissionKey ? { submissionKey, submissionHash } : {}),
        bookingId: `VPC-${randomBytes(4).toString('hex').toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`,
      });
    }
    const emailKey = submissionKey || randomUUID();
    // The appointment is already saved above, so email delivery must never
    // lose it or fail the request. Attempt only the missing emails, in
    // parallel with bounded provider timeouts, and record each outcome.
    if (!emailConfigured()) {
      console.error('Appointment emails are not configured; appointment saved for clinic follow-up', {
        code: 'EMAIL_NOT_CONFIGURED',
        missingVariables: missingEmailConfiguration(),
      });
      appointment.emailErrorCode = 'EMAIL_NOT_CONFIGURED';
      await appointment.save();
    } else {
      const attempts: Array<Promise<void>> = [];
      if (!appointment.emailSentAt) {
        attempts.push(sendAppointmentNotice(appointment, emailKey).then(() => {
          appointment.emailSentAt = new Date();
          if (appointment.patientAckSentAt) appointment.emailErrorCode = undefined;
        }));
      }
      if (!appointment.patientAckSentAt) {
        attempts.push(sendAppointmentAcknowledgement(appointment, `${emailKey}-patient-ack`).then(() => {
          appointment.patientAckSentAt = new Date();
          if (appointment.emailSentAt) appointment.emailErrorCode = undefined;
        }));
      }
      const results = await Promise.allSettled(attempts);
      for (const result of results) {
        if (result.status === 'rejected') {
          console.error('Appointment notification delivery failed', emailFailureDiagnostics(result.reason));
          appointment.emailErrorCode = emailFailureCode(result.reason);
        }
      }
      if (!results.some((result) => result.status === 'rejected')) appointment.emailErrorCode = undefined;
      await appointment.save();
    }
    return res.status(201).json({
      message: 'Your appointment request has been submitted successfully! Our clinic will contact you soon.',
      bookingId: appointment.bookingId,
      clinicEmailSent: Boolean(appointment.emailSentAt),
      patientAcknowledgementSent: Boolean(appointment.patientAckSentAt),
    });
  } catch (error: unknown) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      if ('keyPattern' in error && typeof error.keyPattern === 'object' && error.keyPattern !== null && 'submissionKey' in error.keyPattern) {
        return safeError(res, 'This appointment request is already being processed. Please retry it shortly.', 409);
      }
      return safeError(res, 'That appointment time has just been taken. Please choose another slot.', 409);
    }
    next(error);
  }
});

router.post('/contact', async (req, res, next) => {
  try {
    const rawSubmissionKey = req.get('Idempotency-Key');
    const keyResult = rawSubmissionKey ? z.uuid().safeParse(rawSubmissionKey) : null;
    if (keyResult && !keyResult.success) return safeError(res, 'Invalid submission key.');
    const parsed = contactInput.safeParse(req.body);
    if (!parsed.success) return safeError(res, parsed.error.issues[0]?.message || 'Check the contact details.');
    if (parsed.data.companyFax) return safeError(res, 'Unable to submit this message.');
    if (mongoose.connection.readyState !== 1) {
      res.setHeader('Retry-After', '5');
      return safeError(res, 'The clinic service is temporarily unavailable. Please try again later or contact the clinic by phone.', 503);
    }
    const submissionKey = keyResult?.success ? keyResult.data : undefined;
    let submission: Awaited<ReturnType<typeof ContactSubmission.findOne>> = null;
    if (submissionKey) {
      const submissionHash = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
      submission = await ContactSubmission.findOne({ key: submissionKey });
      if (submission && submission.submissionHash !== submissionHash) {
        return safeError(res, 'This submission key was already used for different contact details.', 409);
      }
      if (submission?.status === 'delivered') {
        res.locals.idempotentReplay = true;
        return res.status(202).json({ message: 'Your message has been received. Thank you for contacting our clinic.', enquiryId: submission.enquiryId, emailSent: true });
      }
      if (submission?.status === 'processing' && submission.processingUntil && submission.processingUntil > new Date()) {
        res.setHeader('Retry-After', '5');
        return safeError(res, 'This message is already being processed. Please retry shortly.', 409);
      }
      const processingUntil = new Date(Date.now() + 2 * 60 * 1000);
      const enquiryIdFor = (existing?: string | null) => existing || `VPC-ENQ-${randomBytes(4).toString('hex').toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`;
      if (!submission) {
        try {
          submission = await ContactSubmission.create({
            key: submissionKey,
            submissionHash,
            status: 'processing',
            processingUntil,
            enquiryId: enquiryIdFor(),
            name: parsed.data.name,
            email: parsed.data.email,
            phone: parsed.data.phone || undefined,
            message: parsed.data.message,
          });
        } catch (error) {
          if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 11000) throw error;
          submission = await ContactSubmission.findOne({ key: submissionKey });
          if (!submission) throw error;
          if (submission.submissionHash !== submissionHash) {
            return safeError(res, 'This submission key was already used for different contact details.', 409);
          }
          if (submission.status === 'delivered') {
            res.locals.idempotentReplay = true;
            return res.status(202).json({ message: 'Your message has been received. Thank you for contacting our clinic.', enquiryId: submission.enquiryId, emailSent: true });
          }
          res.setHeader('Retry-After', '5');
          return safeError(res, 'This message is already being processed. Please retry shortly.', 409);
        }
      } else {
        const claimed = await ContactSubmission.findOneAndUpdate(
          {
            _id: submission._id,
            $or: [
              { status: 'failed' },
              { status: 'processing', processingUntil: { $lte: new Date() } },
            ],
          },
          { $set: { status: 'processing', processingUntil, enquiryId: enquiryIdFor(submission.enquiryId), phone: parsed.data.phone || undefined } },
          { new: true },
        );
        if (!claimed) {
          submission = await ContactSubmission.findOne({ key: submissionKey });
          if (submission?.status === 'delivered') {
            res.locals.idempotentReplay = true;
            return res.status(202).json({ message: 'Your message has been received. Thank you for contacting our clinic.', enquiryId: submission.enquiryId, emailSent: true });
          }
          res.setHeader('Retry-After', '5');
          return safeError(res, 'This message is already being processed. Please retry shortly.', 409);
        }
        submission = claimed;
      }
    } else {
      if (mongoose.connection.readyState === 1) {
        submission = await ContactSubmission.create({
          key: randomUUID(),
          submissionHash: createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex'),
          status: 'processing',
          enquiryId: `VPC-ENQ-${randomBytes(4).toString('hex').toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`,
          name: parsed.data.name,
          email: parsed.data.email,
          phone: parsed.data.phone || undefined,
          message: parsed.data.message,
        });
      }
    }
    if (!emailConfigured()) {
      console.error('Contact notification emails are not configured; enquiry saved for clinic follow-up', {
        code: 'EMAIL_NOT_CONFIGURED',
        missingVariables: missingEmailConfiguration(),
      });
      if (submission) await ContactSubmission.updateOne({ _id: submission._id }, { $set: { status: 'failed', emailErrorCode: 'EMAIL_NOT_CONFIGURED' } });
      // The enquiry is saved above, so report success; the failed status
      // and error code allow a safe retry with the same submission key.
      return res.status(202).json({ message: 'Your message has been received and saved, but the clinic email notification could not be sent.', enquiryId: submission?.enquiryId, emailSent: false });
    }
    try {
      await sendContactNotice(parsed.data, submissionKey || randomUUID(), submission?.enquiryId ?? undefined);
    } catch (error) {
      console.error('Contact message email delivery failed', emailFailureDiagnostics(error));
      if (submission) {
        await ContactSubmission.updateOne(
          { _id: submission._id, status: 'processing' },
          { $set: { status: 'failed', emailErrorCode: emailFailureCode(error) }, $unset: { processingUntil: 1 } },
        );
      }
      return res.status(202).json({ message: 'Your message has been received and saved, but the clinic email notification could not be sent.', enquiryId: submission?.enquiryId, emailSent: false });
    }
    if (submission) {
      const delivered = await ContactSubmission.findOneAndUpdate(
        { _id: submission._id, status: 'processing' },
        { $set: { status: 'delivered', emailSentAt: new Date() }, $unset: { processingUntil: 1, emailErrorCode: 1 } },
        { new: true },
      );
      if (!delivered) throw new Error('Contact submission state could not be marked as delivered.');
    }
    res.status(202).json({ message: 'Your message has been received. Thank you for contacting our clinic.', enquiryId: submission?.enquiryId, emailSent: true });
  } catch (error) {
    next(error);
  }
});
