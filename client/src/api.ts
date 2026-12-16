import { config } from './data';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    response = await fetch(`${config.api}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
  } catch (error) {
    if (error instanceof TypeError || (error instanceof Error && error.name === 'AbortError')) {
      throw new Error('Unable to connect to the clinic server. Please try again later or call the clinic.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (typeof body.message === 'string' && body.message) throw new Error(body.message);
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new Error('The clinic server is temporarily unavailable. Please try again in a few minutes or contact the clinic by phone.');
    }
    throw new Error(`The server returned an error (HTTP ${response.status}). Please try again later.`);
  }
  return body as T;
}

export const api = {
  book: (data: Record<string, unknown>, submissionKey: string) => request<{ message: string; bookingId: string; clinicEmailSent: boolean; patientAcknowledgementSent: boolean }>('/appointments', { method: 'POST', headers: { 'Idempotency-Key': submissionKey }, body: JSON.stringify(data) }),
  contact: (data: Record<string, unknown>, submissionKey: string) => request<{ message: string; enquiryId?: string; emailSent: boolean }>('/contact', { method: 'POST', headers: { 'Idempotency-Key': submissionKey }, body: JSON.stringify(data) }),
};
