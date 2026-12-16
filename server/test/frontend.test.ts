import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('serves the SPA and static assets without swallowing API or asset 404s', async (t) => {
  const [{ default: express }, { serveFrontend }] = await Promise.all([
    import('express'),
    import('../src/frontend.js'),
  ]);
  const buildDirectory = await mkdtemp(join(tmpdir(), 'clinic-frontend-'));
  await mkdir(join(buildDirectory, 'assets'));
  await writeFile(join(buildDirectory, 'index.html'), '<main>Clinic app</main>');
  await writeFile(join(buildDirectory, 'assets', 'app.js'), 'window.clinic = true;');

  const app = express();
  serveFrontend(app, buildDirectory);
  app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));

  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(buildDirectory, { recursive: true, force: true });
  });

  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Clinic app/);

  const spaRoute = await fetch(`${baseUrl}/appointments/book`);
  assert.equal(spaRoute.status, 200);
  assert.match(await spaRoute.text(), /Clinic app/);

  const asset = await fetch(`${baseUrl}/assets/app.js`);
  assert.equal(asset.status, 200);
  assert.match(await asset.text(), /window\.clinic/);

  const missingAsset = await fetch(`${baseUrl}/assets/missing.js`);
  assert.equal(missingAsset.status, 404);
  assert.deepEqual(await missingAsset.json(), { message: 'Route not found.' });

  const unknownApi = await fetch(`${baseUrl}/api/not-found`);
  assert.equal(unknownApi.status, 404);
  assert.deepEqual(await unknownApi.json(), { message: 'Route not found.' });
});
