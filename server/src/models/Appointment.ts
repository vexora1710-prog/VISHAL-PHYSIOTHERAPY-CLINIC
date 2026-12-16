import { Schema, model } from 'mongoose';

export const appointmentStatuses = ['pending', 'confirmed', 'completed', 'cancelled', 'rejected'] as const;
export type AppointmentStatus = (typeof appointmentStatuses)[number];

const appointmentSchema = new Schema({
  bookingId: { type: String, required: true, unique: true, index: true },
  submissionKey: { type: String },
  submissionHash: { type: String },
  emailSentAt: { type: Date },
  patientAckSentAt: { type: Date },
  emailErrorCode: { type: String, maxlength: 50 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  phone: { type: String, required: true, trim: true, maxlength: 20 },
  age: { type: Number, required: true, min: 1, max: 120 },
  gender: { type: String, required: true, enum: ['Male', 'Female', 'Other', 'Prefer not to say'], trim: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  time: { type: String },
  treatment: { type: String, required: true, trim: true, maxlength: 120 },
  healthConcern: { type: String, required: true, trim: true, maxlength: 1000 },
  consent: { type: Boolean, required: true },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  status: { type: String, enum: appointmentStatuses, default: 'pending', required: true },
}, { timestamps: true, versionKey: false });

appointmentSchema.index({ submissionKey: 1 }, { unique: true, sparse: true });

// The compound unique index is the final concurrency-safe guard against two
// requests claiming the same clinic slot, even if they arrive simultaneously.
appointmentSchema.index(
  { date: 1, time: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'confirmed', 'completed'] }, time: { $type: 'string' } },
    name: 'unique_active_appointment_slot',
  },
);

export const Appointment = model('Appointment', appointmentSchema);
