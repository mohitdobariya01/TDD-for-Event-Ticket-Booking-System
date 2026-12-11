import { createApp } from './app.js';
import { createDatabase, initializeSchema } from './config/database.js';
import { loadEnvConfig } from './config/env.js';
import { seedInitialData } from './config/seed.js';

async function startServer(): Promise<void> {
  const env = loadEnvConfig();
  const db = createDatabase(env.dbPath);
  initializeSchema(db);
  await seedInitialData(db, {
    adminName: env.adminName,
    adminEmail: env.adminEmail,
    adminPassword: env.adminPassword,
  });

  const app = createApp(db, {
    jwtSecret: env.jwtSecret,
    jwtExpiresIn: env.jwtExpiresIn,
  });

  app.listen(env.port, () => {
    console.log(`Event Ticket Booking API running on http://localhost:${env.port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
