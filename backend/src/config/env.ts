import dotenv from 'dotenv';

dotenv.config();

export interface EnvConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  dbPath: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export function loadEnvConfig(): EnvConfig {
  return {
    port: Number(process.env.PORT ?? 4000),
    jwtSecret: process.env.JWT_SECRET ?? 'dev-secret-change-in-production',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '24h',
    dbPath: process.env.DB_PATH ?? './data/eventhub.sqlite',
    adminName: process.env.ADMIN_NAME ?? 'System Admin',
    adminEmail: process.env.ADMIN_EMAIL ?? 'admin@eventhub.com',
    adminPassword: process.env.ADMIN_PASSWORD ?? 'Admin@123',
  };
}
