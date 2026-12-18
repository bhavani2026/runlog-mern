import 'dotenv/config';

const parsedPort = Number.parseInt(process.env.PORT ?? '3000', 10);

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: Number.isNaN(parsedPort) || parsedPort <= 0 ? 3000 : parsedPort,
  mongodbUri: (process.env.MONGODB_URI ?? '').trim(),
  corsOrigins: (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
