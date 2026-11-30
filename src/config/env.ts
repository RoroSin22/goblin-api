import 'dotenv/config';

export interface AppConfig {
  env: string;
  port: number;
  host: string;
  apiPrefix: string;
  corsOrigins: string[];
  logFormat: string;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptRounds: number;
}

const toInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toList = (value: string | undefined, fallback: string[]): string[] =>
    value ? value.split(',').map((item) => item.trim()).filter(Boolean) : fallback;

export const config: AppConfig = {
  env: process.env.NODE_ENV ?? 'development',
  port: toInt(process.env.PORT, 3000),
  host: process.env.HOST ?? '0.0.0.0',
  apiPrefix: process.env.API_PREFIX ?? '/api/v1',
  corsOrigins: toList(process.env.CORS_ORIGINS, ['http://localhost:4200', 'http://127.0.0.1:4200']),
  logFormat: process.env.LOG_FORMAT ?? 'dev',
  databaseUrl: process.env.DATABASE_URL ?? 'postgresql://goblin:goblin@localhost:5432/goblin?schema=public',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-insecure-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  bcryptRounds: toInt(process.env.BCRYPT_ROUNDS, 10),
};

export const isProduction = config.env === 'production';
export const isTest = config.env === 'test';

if (isProduction && config.jwtSecret === 'dev-only-insecure-secret') {
  throw new Error('В production необходимо задать JWT_SECRET');
}