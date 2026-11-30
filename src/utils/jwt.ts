import jwt from 'jsonwebtoken';
import { config } from '../config/env.ts';
import { HttpError } from './http-error.ts';

export type Role = 'USER' | 'ADMIN';

export interface TokenPayload {
    sub: number;
    role: Role;
}

export function signToken(payload: TokenPayload): string {
    return jwt.sign(payload, config.jwtSecret, {
        expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
}

export function verifyToken(token: string): TokenPayload {
    try {
        const decoded = jwt.verify(token, config.jwtSecret);
        if (typeof decoded === 'string' || typeof decoded.sub !== 'number') {
            throw new Error('bad payload');
        }
        return { sub: decoded.sub, role: decoded.role === 'ADMIN' ? 'ADMIN' : 'USER' };
    } catch {
        throw HttpError.unauthorized('Токен недействителен или истёк');
    }
}