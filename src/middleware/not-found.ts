import type { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/http-error.ts';

export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(HttpError.notFound(`Маршрут ${req.method} ${req.originalUrl} не найден`));
}