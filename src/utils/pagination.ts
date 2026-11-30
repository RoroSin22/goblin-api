import { z } from 'zod';

export const pageQuery = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
});

export type PageQuery = z.infer<typeof pageQuery>;

export const skip = (page: number, limit: number): number => (page - 1) * limit;

export interface Meta {
    total: number;
    page: number;
    limit: number;
    pages: number;
}

export const meta = (total: number, page: number, limit: number): Meta => ({
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
});