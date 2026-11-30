import { createApp } from './app.ts';
import { config } from './config/env.ts';
import { checkDatabase, prisma } from './lib/prisma.ts';

const app = createApp();

async function main(): Promise<void> {
  await checkDatabase();
  console.log('PostgreSQL: соединение установлено');

  const server = app.listen(config.port, config.host, () => {
    console.log(`API:      http://127.0.0.1:${config.port}${config.apiPrefix}`);
    console.log(`Swagger:  http://127.0.0.1:${config.port}/docs`);
    console.log(`Health:   http://127.0.0.1:${config.port}/health`);
    console.log(`Окружение: ${config.env}`);
  });

  const shutdown = (signal: string): void => {
    console.log(`\n${signal} — закрываю сервер…`);
    server.close(() => {
      prisma.$disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error) => {
  console.error('Не удалось запустить API. Проверьте DATABASE_URL и что Postgres поднят.', error);
  process.exit(1);
});