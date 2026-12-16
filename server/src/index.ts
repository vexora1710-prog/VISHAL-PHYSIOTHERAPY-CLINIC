import { app, connectToDatabase } from './app.js';
import { config } from './config.js';

// Start the API even when Atlas is temporarily unreachable. The health route
// and form endpoints report database availability, and requests retry the DB.
// This keeps the local frontend usable while the owner configures credentials.
const server = app.listen(config.PORT, () => {
  console.info(`Clinic API listening on port ${config.PORT}.`);
  void connectToDatabase()
    .then(() => console.info('MongoDB connected successfully.'))
    .catch((error: unknown) => {
      console.error('MongoDB is not connected yet. Check server/.env and Atlas Network Access.',
        error instanceof Error ? error.message : 'unknown error');
    });
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
