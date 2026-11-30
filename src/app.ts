import { readFileSync } from 'node:fs';
import express, { type Express } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { parse as parseYaml } from 'yaml';
import { config, isProduction, isTest } from './config/env.ts';
import apiRouter from './api/index.ts';
import { notFound } from './middleware/not-found.ts';
import { errorHandler } from './middleware/error-handler.ts';
import { prisma } from './lib/prisma.ts';

const openapi = parseYaml(readFileSync(new URL('../docs/openapi.yaml', import.meta.url), 'utf8')) as Record<string, unknown>;

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(cors({
    origin: config.corsOrigins,
    methods: ['HEAD', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Total-Count', 'Location'],
  }));

  app.use(express.json({ limit: '200kb' }));

  if (!isTest) app.use(morgan(isProduction ? 'combined' : config.logFormat));

  app.get('/openapi.json', (_req, res) => { res.json(openapi); });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'Лавка гоблина API' }));

  app.get('/health', async (_req, res) => {
    let database = 'ok';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'unavailable';
    }
    res.status(database === 'ok' ? 200 : 503).json({
      status: database === 'ok' ? 'ok' : 'degraded',
      database,
      env: config.env,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use(config.apiPrefix, apiRouter);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}