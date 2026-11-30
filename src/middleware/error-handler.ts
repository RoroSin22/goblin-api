import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { isProduction, isTest } from '../config/env.ts';

interface ShapeError {
  status?: number;
  statusCode?: number;
  message?: string;
  details?: unknown;
  type?: string;
  stack?: string;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const e = (err ?? {}) as ShapeError;
  let status = e.status ?? e.statusCode ?? 500;
  let message = e.message ?? 'Внутренняя ошибка сервера';
  let details = e.details;

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      status = 409;
      message = 'Запись с таким уникальным значением уже существует';
      details = { target: err.meta?.target };
    } else if (err.code === 'P2025') {
      status = 404;
      message = 'Запись не найдена';
    } else if (err.code === 'P2003') {
      status = 409;
      message = 'Нарушение целостности: есть связанные записи';
      details = { field: err.meta?.field_name };
    } else {
      status = 400;
      message = `Ошибка запроса к БД (${err.code})`;
    }
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    status = 400;
    message = 'Некорректные данные для запроса к БД';
  } else if (err instanceof Prisma.PrismaClientInitializationError) {
    status = 503;
    message = 'База данных недоступна';
  } else if (e.type === 'entity.parse.failed') {
    status = 400;
    message = 'Тело запроса не является корректным JSON';
  } else if (e.type === 'entity.too.large') {
    status = 413;
    message = 'Слишком большое тело запроса';
  }

  if (status >= 500) {
    if (!isTest) console.error(err);
    if (isProduction) message = status === 503 ? message : 'Внутренняя ошибка сервера';
  }

  res.status(status).json({
    error: {
      status,
      message,
      ...(details ? { details } : {}),
      path: req.originalUrl,
      ...(isProduction ? {} : { stack: e.stack }),
    },
  });
}