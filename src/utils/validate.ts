import type { z } from 'zod';
import { HttpError } from './http-error.ts';
import type { FieldError } from '../schemas.ts';

/**
 * Валидация через zod. Дженерик по типу СХЕМЫ, а не по типу результата —
 * иначе TS выводит Input-тип и поля с .default() становятся необязательными.
 */
export function parse<S extends z.ZodTypeAny>(schema: S, data: unknown): z.output<S> {
    const result = schema.safeParse(data);
    if (!result.success) {
        const details: FieldError[] = result.error.issues.map((issue) => ({
            field: issue.path.join('.') || '(root)',
            message: issue.message,
        }));
        throw HttpError.unprocessable('Проверьте поля запроса', details);
    }
    return result.data as z.output<S>;
}

/** Идентификатор в URL: числовой id или строковый slug. */
export function idOrSlug(value: string): { id: number } | { slug: string } {
    return /^\d+$/.test(value) ? { id: Number(value) } : { slug: value };
}