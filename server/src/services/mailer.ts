import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { config, emailConfigured, resendConfigured, smtpConfigured } from '../config.js';

const clinicEmail = config.CLINIC_EMAIL;
const clinicLogoCid = 'clinic-logo';

type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  idempotencyKey?: string;
  attachments?: Array<{ filename: string; content: string; content_id: string }>;
};

class EmailDeliveryError extends Error {
  constructor(
    readonly code: string,
    readonly providerStatus?: number,
    readonly providerCategory?: string,
  ) {
    super(code);
    this.name = 'EmailDeliveryError';
  }
}

export function emailFailureMessage(_error?: unknown): string {
  return 'We could not send your request right now. Please try again later or contact the clinic by phone.';
}

export function emailFailureCode(error: unknown): string {
  return error instanceof EmailDeliveryError ? error.code : 'EMAIL_DELIVERY_FAILED';
}

export function emailFailureDiagnostics(error: unknown): {
  code: string;
  providerStatus?: number;
  providerCategory?: string;
} {
  if (!(error instanceof EmailDeliveryError)) return { code: 'EMAIL_DELIVERY_FAILED' };
  return {
    code: error.code,
    ...(error.providerStatus ? { providerStatus: error.providerStatus } : {}),
    ...(error.providerCategory ? { providerCategory: error.providerCategory } : {}),
  };
}

function providerFailureCategory(status: number, result: unknown): string {
  const message = typeof result === 'object' && result !== null && 'message' in result
    && typeof result.message === 'string'
    ? result.message.toLowerCase()
    : '';
  if (status === 401) return 'RESEND_AUTHENTICATION_REJECTED';
  if (status === 429) return 'RESEND_RATE_LIMITED';
  if (/(unverified|not verified)/.test(message) && /(domain|sender)/.test(message)) {
    return 'RESEND_SENDER_DOMAIN_UNVERIFIED';
  }
  if (/(recipient|email address)/.test(message) && /(invalid|not allowed|rejected)/.test(message)) {
    return 'RESEND_RECIPIENT_REJECTED';
  }
  if (status === 403) return 'RESEND_PERMISSION_OR_SENDER_REJECTED';
  if (status >= 400 && status < 500) return 'RESEND_VALIDATION_REJECTED';
  return 'RESEND_PROVIDER_UNAVAILABLE';
}

async function deliverResend(message: EmailMessage): Promise<void> {
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        ...(message.idempotencyKey ? { 'Idempotency-Key': message.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: `Vishal Physiotherapy Clinic <${config.VERIFIED_SENDER_EMAIL}>`,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        ...(message.attachments ? { attachments: message.attachments } : {}),
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    const code = error instanceof Error && error.name === 'TimeoutError'
      ? 'EMAIL_PROVIDER_TIMEOUT'
      : 'EMAIL_PROVIDER_UNAVAILABLE';
    throw new EmailDeliveryError(code);
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new EmailDeliveryError(`EMAIL_PROVIDER_HTTP_${response.status}`);
  }
  if (!response.ok) {
    throw new EmailDeliveryError(
      `EMAIL_PROVIDER_HTTP_${response.status}`,
      response.status,
      providerFailureCategory(response.status, result),
    );
  }
  if (typeof result !== 'object' || result === null || !('id' in result) || typeof result.id !== 'string' || !result.id) {
    throw new EmailDeliveryError('EMAIL_PROVIDER_INVALID_RESPONSE');
  }
}

let smtpTransporter: Transporter | undefined;

function getSmtpTransporter(): Transporter {
  smtpTransporter ??= nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
  });
  return smtpTransporter;
}

function smtpFromAddress(): string {
  const mailFrom = config.MAIL_FROM?.trim();
  if (mailFrom) {
    const bracketed = mailFrom.match(/<([^>]+)>/);
    const candidate = (bracketed?.[1] || mailFrom).trim();
    if (candidate.includes('@')) return candidate;
  }
  return String(config.SMTP_USER);
}

function smtpFailure(error: unknown): EmailDeliveryError {
  const record = typeof error === 'object' && error !== null ? error as Record<string, unknown> : {};
  const code = typeof record.code === 'string' ? record.code : '';
  const responseCode = typeof record.responseCode === 'number' ? record.responseCode : undefined;
  if (code === 'EAUTH' || responseCode === 535) {
    return new EmailDeliveryError('SMTP_AUTH_REJECTED', responseCode ?? 535, 'GMAIL_AUTHENTICATION_REJECTED');
  }
  if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET' || code === 'ECONNREFUSED' || code === 'ENOTFOUND') {
    return new EmailDeliveryError('SMTP_PROVIDER_UNAVAILABLE', responseCode, 'GMAIL_SMTP_UNAVAILABLE');
  }
  return new EmailDeliveryError(
    responseCode ? `SMTP_PROVIDER_HTTP_${responseCode}` : 'SMTP_DELIVERY_FAILED',
    responseCode,
    'GMAIL_SMTP_REJECTED',
  );
}

async function deliverSmtp(message: EmailMessage): Promise<void> {
  let result: { messageId?: string };
  try {
    result = await getSmtpTransporter().sendMail({
      from: `Vishal Physiotherapy Clinic <${smtpFromAddress()}>`,
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      ...(message.attachments ? {
        attachments: message.attachments.map((attachment) => ({
          filename: attachment.filename,
          content: Buffer.from(attachment.content, 'base64'),
          cid: attachment.content_id,
        })),
      } : {}),
    });
  } catch (error) {
    throw smtpFailure(error);
  }
  if (!result || typeof result.messageId !== 'string' || !result.messageId) {
    throw new EmailDeliveryError('EMAIL_PROVIDER_INVALID_RESPONSE');
  }
}

async function deliver(message: EmailMessage): Promise<void> {
  if (!emailConfigured()) throw new EmailDeliveryError('EMAIL_NOT_CONFIGURED');
  if (resendConfigured()) return deliverResend(message);
  if (smtpConfigured()) return deliverSmtp(message);
  throw new EmailDeliveryError('EMAIL_NOT_CONFIGURED');
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

function formatSubmissionTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'long',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function formatAppointmentDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) return date;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(parsed);
}

function optionalValue(value?: string | null): string {
  return value?.trim() ? value : 'Not provided';
}

function formatMultilineHtml(value: string): string {
  return escapeHtml(value).replace(/\r\n?|\n/g, '<br>');
}

type LogoAttachment = { filename: string; content: string; content_id: string };
let logoAttachmentCache: Promise<LogoAttachment[] | undefined> | undefined;

// The logo file may not be traced into the serverless function bundle, so a
// missing file must never block the email itself: try the source-relative
// and project-root paths, then fall back to sending without the attachment.
function clinicLogoAttachments(): Promise<LogoAttachment[] | undefined> {
  logoAttachmentCache ??= (async () => {
    const candidates = [
      resolve(__dirname, '../../assets/vishal-physiotherapy-clinic-logo.png'),
      resolve(process.cwd(), 'server/assets/vishal-physiotherapy-clinic-logo.png'),
    ];
    for (const candidate of candidates) {
      try {
        const content = await readFile(candidate);
        return [{ filename: 'vishal-physiotherapy-clinic-logo.png', content: content.toString('base64'), content_id: clinicLogoCid }];
      } catch {
        // Try the next candidate path.
      }
    }
    return undefined;
  })();
  return logoAttachmentCache;
}

function safeSubjectName(name: string): string {
  return name.replace(/[\r\n\x00-\x1f\x7f]+/g, ' ').trim();
}

function emailHeader(): string {
  return `<tr><td bgcolor="#145C50" style="background-color:#145C50;padding:28px 32px;border-radius:12px 12px 0 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td width="116" valign="middle" style="padding-right:16px;">
          <img src="cid:${clinicLogoCid}" width="100" alt="Vishal Physiotherapy Clinic logo" style="display:block;width:100px;height:auto;max-width:100%;border:0;">
        </td>
        <td valign="middle">
          <div style="color:#C7E4DC;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:16px;letter-spacing:1.6px;text-transform:uppercase;">Physiotherapy &amp; Rehabilitation</div>
          <div style="padding-top:4px;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:22px;font-weight:700;letter-spacing:.5px;">VISHAL PHYSIOTHERAPY CLINIC</div>
        </td>
      </tr>
    </table>
  </td></tr>`;
}

function emailFrame(preheader: string, content: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>Vishal Physiotherapy Clinic</title></head>
<body style="margin:0;padding:0;background-color:#F1F7F5;">
  <div style="display:none;font-size:1px;color:#F1F7F5;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F1F7F5" style="width:100%;background-color:#F1F7F5;">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
        ${emailHeader()}
        ${content}
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function detailRows(rows: Array<{ label: string; value: string }>): string {
  return rows.map(({ label, value }, index) => `<tr>
    <td style="padding:${index === 0 ? '4px' : '12px'} 0 12px;border-bottom:${index === rows.length - 1 ? '0' : '1px solid #E8F0ED'};font-family:Arial,Helvetica,sans-serif;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="42%" valign="top" style="padding-right:12px;color:#64748B;font-size:13px;line-height:20px;">${escapeHtml(label)}</td>
          <td valign="top" style="color:#1E293B;font-size:14px;line-height:21px;font-weight:600;word-break:break-word;overflow-wrap:anywhere;">${value}</td>
        </tr>
      </table>
    </td>
  </tr>`).join('');
}

function informationCard(title: string, rows: Array<{ label: string; value: string }>): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border:1px solid #DCEAE5;border-radius:10px;background-color:#FFFFFF;">
    <tr><td style="padding:18px 20px 8px;color:#145C50;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;font-weight:700;">${title}</td></tr>
    <tr><td style="padding:0 20px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detailRows(rows)}</table>
    </td></tr>
  </table>`;
}

function contentBox(label: string, value: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F1F7F5" style="width:100%;margin-top:12px;background-color:#F1F7F5;border:1px solid #DCEAE5;border-radius:8px;">
    <tr><td style="padding:14px 16px;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;word-break:break-word;overflow-wrap:anywhere;">
      <div style="padding-bottom:6px;color:#64748B;font-size:11px;line-height:16px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;">${label}</div>
      ${value}
    </td></tr>
  </table>`;
}

function emailFooter(message: string, detail: string): string {
  return `<tr><td align="center" style="padding:24px 20px 8px;color:#64748B;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:19px;">
    <strong style="color:#145C50;font-size:13px;">Vishal Physiotherapy Clinic</strong><br>
    ${message}<br>
    ${detail ? `<span style="color:#1C7463;">${detail}</span>` : ''}
  </td></tr>`;
}

export async function sendAppointmentNotice(appointment: {
  bookingId: string; name: string; age: number; gender: string; email: string; phone: string;
  date: string; time?: string | null; treatment: string; healthConcern: string; notes?: string;
  consent: boolean; createdAt?: Date;
}, idempotencyKey?: string): Promise<void> {
  const submittedAt = formatSubmissionTime(appointment.createdAt);
  const preferredDate = formatAppointmentDate(appointment.date);
  const concern = optionalValue(appointment.healthConcern);
  const notes = optionalValue(appointment.notes);
  const patientRows = [
    { label: 'Patient Full Name', value: escapeHtml(appointment.name) },
    { label: 'Email Address', value: escapeHtml(appointment.email) },
    { label: 'Mobile Number', value: escapeHtml(appointment.phone) },
    { label: 'Age', value: escapeHtml(String(appointment.age)) },
    { label: 'Gender', value: escapeHtml(appointment.gender) },
    { label: 'Preferred Appointment Date', value: escapeHtml(preferredDate) },
  ];
  const referenceRows = [
    { label: 'Consent Status', value: appointment.consent ? 'Granted' : 'Not granted' },
    { label: 'Appointment Reference Number', value: escapeHtml(appointment.bookingId) },
    { label: 'Submission Date and Time', value: escapeHtml(submittedAt) },
  ];
  const html = emailFrame('A new appointment request is waiting for your review.', `
    <tr><td style="padding:28px 28px 8px;background-color:#FFFFFF;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td valign="top">
            <h1 style="margin:0;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:31px;font-weight:700;">New Appointment Request</h1>
            <p style="margin:8px 0 0;color:#64748B;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;">A new patient request has been received. Please review the details below.</p>
          </td>
        </tr>
      </table>
      ${informationCard('PATIENT INFORMATION', patientRows)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border:1px solid #DCEAE5;border-radius:10px;background-color:#FFFFFF;">
        <tr><td style="padding:18px 20px 2px;color:#145C50;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;font-weight:700;">TREATMENT INFORMATION</td></tr>
        <tr><td style="padding:0 20px 18px;font-family:Arial,Helvetica,sans-serif;">
          <div style="padding-top:10px;color:#64748B;font-size:12px;line-height:18px;">Selected Treatment</div>
          <div style="padding-top:3px;color:#1E293B;font-size:14px;line-height:21px;font-weight:600;word-break:break-word;overflow-wrap:anywhere;">${escapeHtml(appointment.treatment)}</div>
          ${contentBox('Brief Description of Health Concern', formatMultilineHtml(concern))}
          ${contentBox('Additional Notes', formatMultilineHtml(notes))}
        </td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border:1px solid #B9DED2;border-radius:10px;background-color:#EAF5F1;">
        <tr><td style="padding:18px 20px 4px;color:#145C50;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;font-weight:700;">APPOINTMENT REFERENCE</td></tr>
        <tr><td style="padding:0 20px 12px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detailRows(referenceRows)}</table>
        </td></tr>
      </table>
    </td></tr>
    ${emailFooter('Thank you for choosing our clinic.', 'Professional Care | Better Recovery')}
    <tr><td style="padding:12px 0 20px;"></td></tr>`);
  await deliver({
    to: clinicEmail,
    replyTo: appointment.email,
    idempotencyKey,
    subject: `NEW APPOINTMENT REQUEST – ${safeSubjectName(appointment.name)}`,
    attachments: await clinicLogoAttachments(),
    text: [
      'VISHAL PHYSIOTHERAPY CLINIC',
      'New Appointment Request',
      '',
      'PATIENT INFORMATION',
      `Patient Full Name: ${appointment.name}`,
      `Email Address: ${appointment.email}`,
      `Mobile Number: ${appointment.phone}`,
      `Age: ${appointment.age}`,
      `Gender: ${appointment.gender}`,
      `Preferred Appointment Date: ${preferredDate}`,
      `Consent Status: ${appointment.consent ? 'Granted' : 'Not granted'}`,
      '',
      'TREATMENT INFORMATION',
      `Selected Treatment: ${appointment.treatment}`,
      `Brief Description of Health Concern: ${concern}`,
      `Additional Notes: ${notes}`,
      '',
      'APPOINTMENT REFERENCE',
      `Appointment Reference Number: ${appointment.bookingId}`,
      `Submission Date and Time: ${submittedAt}`,
      '',
      'Vishal Physiotherapy Clinic',
      'Thank you for choosing our clinic.',
      'Professional Care | Better Recovery',
    ].join('\n'),
    html,
  });
}

export async function sendAppointmentAcknowledgement(appointment: {
  bookingId: string; name: string; email: string; date: string; treatment: string; createdAt?: Date;
}, idempotencyKey?: string): Promise<void> {
  const submittedAt = formatSubmissionTime(appointment.createdAt);
  const preferredDate = formatAppointmentDate(appointment.date);
  const disclaimer = 'Your appointment request has been received. The clinic will contact you to confirm your appointment. This is not a confirmed appointment.';
  const html = emailFrame('Your appointment request has been received by Vishal Physiotherapy Clinic.', `
    <tr><td style="padding:28px 28px 8px;background-color:#FFFFFF;">
      <h1 style="margin:0;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:31px;font-weight:700;">Appointment Request Received</h1>
      <p style="margin:8px 0 0;color:#64748B;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;">Thank you, ${escapeHtml(appointment.name)}. We have received your appointment request.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border:1px solid #B9DED2;border-radius:10px;background-color:#EAF5F1;">
        <tr><td style="padding:18px 20px 4px;color:#145C50;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;font-weight:700;">REQUEST DETAILS</td></tr>
        <tr><td style="padding:0 20px 12px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detailRows([
            { label: 'Booking Reference', value: escapeHtml(appointment.bookingId) },
            { label: 'Preferred Appointment Date', value: escapeHtml(preferredDate) },
            { label: 'Treatment', value: escapeHtml(appointment.treatment) },
            { label: 'Submission Date and Time', value: escapeHtml(submittedAt) },
          ])}</table>
        </td></tr>
      </table>
      <p style="margin:16px 0 0;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;">${escapeHtml(disclaimer)}</p>
    </td></tr>
    ${emailFooter('Thank you for choosing our clinic.', 'Professional Care | Better Recovery')}
    <tr><td style="padding:12px 0 20px;"></td></tr>`);
  await deliver({
    to: appointment.email,
    replyTo: clinicEmail,
    idempotencyKey,
    subject: 'Appointment Request Received – Vishal Physiotherapy Clinic',
    attachments: await clinicLogoAttachments(),
    text: [
      'VISHAL PHYSIOTHERAPY CLINIC',
      'Appointment Request Received',
      '',
      `Dear ${appointment.name},`,
      '',
      disclaimer,
      '',
      `Booking Reference: ${appointment.bookingId}`,
      `Preferred Appointment Date: ${preferredDate}`,
      `Treatment: ${appointment.treatment}`,
      `Submission Date and Time: ${submittedAt}`,
      '',
      'Vishal Physiotherapy Clinic',
      'Thank you for choosing our clinic.',
      'Professional Care | Better Recovery',
    ].join('\n'),
    html,
  });
}

export async function sendContactNotice(
  data: { name: string; email: string; message: string; phone?: string },
  idempotencyKey?: string,
  enquiryId?: string,
): Promise<void> {
  const submittedAt = formatSubmissionTime();
  const visitorRows = [
    { label: 'Sender Name', value: escapeHtml(data.name) },
    { label: 'Sender Email', value: escapeHtml(data.email) },
  ];
  if (data.phone?.trim()) visitorRows.push({ label: 'Phone Number', value: escapeHtml(data.phone.trim()) });
  const referenceRows = [
    ...(enquiryId ? [{ label: 'Enquiry ID', value: escapeHtml(enquiryId) }] : []),
    { label: 'Submission Date and Time', value: escapeHtml(submittedAt) },
  ];
  const html = emailFrame('A new contact enquiry has been received from your website.', `
    <tr><td style="padding:28px 28px 8px;background-color:#FFFFFF;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td valign="top">
            <h1 style="margin:0;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:31px;font-weight:700;">New Contact Message</h1>
            <p style="margin:8px 0 0;color:#64748B;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;">A visitor has sent a message through your website.</p>
          </td>
          <td width="1" valign="top" align="right" style="padding-left:12px;">
            <span style="display:inline-block;padding:6px 10px;border:1px solid #B9DED2;border-radius:20px;background-color:#EAF5F1;color:#145C50;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:15px;font-weight:700;white-space:nowrap;">New Message</span>
          </td>
        </tr>
      </table>
      ${informationCard('VISITOR INFORMATION', [
        ...visitorRows,
        ...referenceRows,
      ])}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border:1px solid #B9DED2;border-radius:10px;background-color:#EAF5F1;">
        <tr><td style="padding:18px 20px 2px;color:#145C50;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;font-weight:700;">MESSAGE CONTENT</td></tr>
        <tr><td style="padding:0 20px 18px;">
          ${contentBox('Visitor Message', formatMultilineHtml(data.message))}
        </td></tr>
      </table>
    </td></tr>
    ${emailFooter('New enquiry received from your website.', '')}
    <tr><td style="padding:12px 0 20px;"></td></tr>`);
  await deliver({
    to: clinicEmail,
    replyTo: data.email,
    idempotencyKey,
    subject: 'New Contact Enquiry – Vishal Physiotherapy Clinic',
    attachments: await clinicLogoAttachments(),
    text: [
      'VISHAL PHYSIOTHERAPY CLINIC',
      'New Contact Enquiry',
      '',
      'VISITOR INFORMATION',
      `Sender Name: ${data.name}`,
      `Sender Email: ${data.email}`,
      ...(data.phone?.trim() ? [`Phone Number: ${data.phone.trim()}`] : []),
      ...(enquiryId ? [`Enquiry ID: ${enquiryId}`] : []),
      `Submission Date and Time: ${submittedAt}`,
      '',
      'MESSAGE CONTENT',
      data.message,
      '',
      'Vishal Physiotherapy Clinic',
      'New enquiry received from your website.',
    ].join('\n'),
    html,
  });
}
