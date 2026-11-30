import { PrismaClient } from '@prisma/client';
import { config } from '../config/env.ts';

export const prisma = new PrismaClient({
    log: config.env === 'development' ? ['warn', 'error'] : ['error'],
});

export async function checkDatabase(): Promise<void> {
    await prisma.$queryRaw`SELECT 1`;
}