import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';

test('CORS accepts the production clinic site and rejects other origins', async () => {
  process.env.NODE_ENV = 'test';
  process.env.CLIENT_ORIGIN = 'https://configured.example';

  const { app } = await import('../src/app.js');
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}/api/contact`;
  const preflightHeaders = {
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type,idempotency-key',
  };

  try {
    const allowed = await fetch(url, {
      method: 'OPTIONS',
      headers: { ...preflightHeaders, Origin: 'https://vishal-physiotherapy-clinic.vercel.app' },
    });
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://vishal-physiotherapy-clinic.vercel.app');

    const rejected = await fetch(url, {
      method: 'OPTIONS',
      headers: { ...preflightHeaders, Origin: 'https://untrusted.example' },
    });
    assert.equal(rejected.status, 403);
    assert.equal(rejected.headers.get('access-control-allow-origin'), null);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
