import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';

test('form endpoints reject invalid data and fail fast when the database is unavailable', async () => {
  process.env.RESEND_API_KEY = '';
  process.env.VERIFIED_SENDER_EMAIL = '';
  process.env.SMTP_USER = '';
  process.env.SMTP_PASS = '';
  process.env.GMAIL_USER = '';
  process.env.GMAIL_PASS = '';
  process.env.GMAIL_APP_PASSWORD = '';

  const [{ default: express }, { router }] = await Promise.all([
    import('express'),
    import('../src/routes.js'),
  ]);
  const app = express();
  app.use(express.json());
  app.use('/api', router);
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  try {
    const invalidAppointment = await fetch(`${baseUrl}/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(invalidAppointment.status, 400);

    const invalidContact = await fetch(`${baseUrl}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Valid name', email: 'not-an-email', message: 'Hello there.' }),
    });
    assert.equal(invalidContact.status, 400);

    // No database is connected in this harness, so a valid appointment is
    // refused fast with 503 instead of hanging or reporting success.
    const validAppointment = await fetch(`${baseUrl}/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sample Patient',
        email: 'patient@example.test',
        phone: '+91 90000 00000',
        age: 35,
        gender: 'Female',
        date: '2099-01-15',
        treatment: 'Spine Care',
        healthConcern: 'Back discomfort',
        consent: true,
      }),
    });
    assert.equal(validAppointment.status, 503);
    const appointmentError = await validAppointment.json() as { message: string };
    assert.ok(appointmentError.message.includes('try again later'));
    assert.ok(!appointmentError.message.includes('RESEND_API_KEY'));

    const validContact = await fetch(`${baseUrl}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Visitor Name', email: 'visitor@example.test', message: 'Please contact me.' }),
    });
    assert.equal(validContact.status, 503);
    const contactError = await validContact.json() as { message: string };
    assert.ok(contactError.message.includes('try again later'));
    assert.ok(!contactError.message.includes('RESEND_API_KEY'));

    for (const [path, method] of [
      ['/admin/login', 'POST'],
      ['/admin/dashboard', 'GET'],
      ['/admin/appointments', 'GET'],
      ['/analytics/event', 'POST'],
    ]) {
      const response = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(response.status, 404, `${method} ${path} should not be exposed`);
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
