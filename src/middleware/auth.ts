import type { RequestHandler, Response } from 'express';
import { HttpError } from '../utils/http-error.ts';
import { verifyToken, type TokenPayload } from '../utils/jwt.ts';

const bearer = (header: string | undefined): string | null => {
    const [scheme, token] = (header ?? '').split(' ');
    return scheme === 'Bearer' && token ? token : null;
};

export const requireAuth: RequestHandler = (req, res, next) => {
    const token = bearer(req.headers.authorization);
    if (!token) throw HttpError.unauthorized('Нужен заголовок Authorization: Bearer <token>');
    res.locals.user = verifyToken(token);
    next();
};

export const optionalAuth: RequestHandler = (req, res, next) => {
    const token = bearer(req.headers.authorization);
    if (token) {
        try {
            res.locals.user = verifyToken(token);
        } catch {
            res.locals.user = undefined;
        }
    }
    next();
};

export const requireAdmin: RequestHandler = (_req, res, next) => {
    if (currentUser(res).role !== 'ADMIN') throw HttpError.forbidden('Действие доступно только администратору');
    next();
};

export function currentUser(res: Response): TokenPayload {
    const user = res.locals.user as TokenPayload | undefined;
    if (!user) throw HttpError.unauthorized();
    return user;
}

export function optionalUser(res: Response): TokenPayload | undefined {
    return res.locals.user as TokenPayload | undefined;
}

export const canTouch = (res: Response, ownerId: number | null): boolean => {
    const user = currentUser(res);
    return user.role === 'ADMIN' || (ownerId !== null && user.sub === ownerId);
};