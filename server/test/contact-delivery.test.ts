import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';

test('contact endpoint does not claim delivery when MongoDB is unavailable', async () => {
  process.env.RESEND_API_KEY = 're_test_mock_key';
  process.env.VERIFIED_SENDER_EMAIL = 'notifications@example.test';
  process.env.CLINIC_EMAIL = 'vishalphysioclinic@gmail.com';
  process.env.SMTP_USER = '';
  process.env.SMTP_PASS = '';
  process.env.GMAIL_USER = '';
  process.env.GMAIL_PASS = '';
  process.env.GMAIL_APP_PASSWORD = '';

  const [{ default: express }, { router }] = await Promise.all([
    import('express'),
    import('../src/routes.js'),
  ]);
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = async (input, init) => {
    if (String(input) !== 'https://api.resend.com/emails') return originalFetch(input, init);
    requests.push({ url: String(input), init });
    return new Response(JSON.stringify({ id: 'mock-contact-email-id' }), { status: 200 });
  };

  const app = express();
  app.use(express.json());
  app.use('/api', router);
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}/api/contact`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Visitor Name', email: 'visitor@example.test', message: 'Please contact me.' }),
    });
    assert.equal(response.status, 503);
    assert.equal(requests.length, 0, 'email must not be sent unless the enquiry is saved');
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
