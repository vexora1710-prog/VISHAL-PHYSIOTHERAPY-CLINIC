import { Schema, model } from 'mongoose';

const contactSubmissionSchema = new Schema({
  key: { type: String, required: true, unique: true },
  submissionHash: { type: String, required: true },
  status: { type: String, enum: ['processing', 'failed', 'delivered'], required: true },
  processingUntil: { type: Date },
  emailSentAt: { type: Date },
  emailErrorCode: { type: String, maxlength: 50 },
  enquiryId: { type: String, unique: true, sparse: true, maxlength: 40 },
  phone: { type: String, trim: true, maxlength: 20 },
  name: { type: String, trim: true, maxlength: 100 },
  email: { type: String, lowercase: true, trim: true, maxlength: 254 },
  message: { type: String, trim: true, maxlength: 2000 },
}, { timestamps: true, versionKey: false });

contactSubmissionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const ContactSubmission = model('ContactSubmission', contactSubmissionSchema);
