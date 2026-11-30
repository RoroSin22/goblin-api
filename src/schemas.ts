import { z } from 'zod';
import { pageQuery } from './utils/pagination.ts';

export interface FieldError {
    field: string;
    message: string;
}

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Слаг: латиница, цифры и дефисы').min(2).max(60);
const money = z.number().int().min(0).max(1_000_000);

export const deliveryMethod = z.enum(['pickup', 'delivery']);
export const paymentMethod = z.enum(['card', 'cash']);
export const orderStatus = z.enum(['pending', 'accepted', 'shipped', 'delivered', 'cancelled']);
export const role = z.enum(['USER', 'ADMIN']);

/* ---------- справочники ---------- */
export const authorCreate = z.object({
    name: z.string().trim().min(2).max(160),
    bio: z.string().trim().max(4000).nullish(),
});
export const authorUpdate = authorCreate.partial();

export const genreCreate = z.object({
    slug,
    label: z.string().trim().min(2).max(80),
    description: z.string().trim().max(2000).nullish(),
});
export const genreUpdate = genreCreate.partial();

export const tagCreate = z.object({
    slug,
    label: z.string().trim().min(2).max(80),
});
export const tagUpdate = tagCreate.partial();

/* ---------- книги ---------- */
export const bookCreate = z.object({
    slug,
    title: z.string().trim().min(1).max(240),
    price: money,
    year: z.number().int().min(-3000).max(2100),
    pages: z.number().int().min(1).max(20000),
    inStock: z.number().int().min(0).max(100000).default(0),
    description: z.string().trim().min(1).max(8000),
    cover: z.string().trim().max(240).optional(),
    authorId: z.number().int().positive(),
    genreId: z.number().int().positive(),
    tags: z.array(slug).max(20).default([]),
});
export const bookUpdate = bookCreate.partial();

export const bookQuery = pageQuery.extend({
    q: z.string().trim().max(120).optional(),
    genre: z.string().trim().max(60).optional(),
    authorId: z.coerce.number().int().positive().optional(),
    tag: z.string().trim().max(60).optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    inStock: z.enum(['true', 'false']).optional(),
    sort: z.enum(['price_asc', 'price_desc', 'title', 'year', 'newest']).default('price_asc'),
});

/* ---------- отзывы ---------- */
export const reviewCreate = z.object({
    bookId: z.number().int().positive(),
    rating: z.number().int().min(1).max(5),
    text: z.string().trim().min(3).max(4000),
});
export const reviewUpdate = z.object({
    rating: z.number().int().min(1).max(5),
    text: z.string().trim().min(3).max(4000),
}).partial();
export const reviewQuery = pageQuery.extend({
    book: z.string().trim().max(80).optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
});

/* ---------- заказы ---------- */
export const orderCreate = z.object({
    customer: z.object({
        name: z.string().trim().min(2).max(120),
        phone: z.string().trim().regex(/^\+?[\d\s()-]{10,18}$/, 'Некорректный номер телефона'),
        email: z.string().trim().email().max(160),
    }),
    method: deliveryMethod.default('pickup'),
    payment: paymentMethod.default('card'),
    address: z.string().trim().max(300).optional(),
    comment: z.string().trim().max(2000).optional(),
    items: z.array(z.object({
        id: z.union([z.string().trim().min(1), z.number().int().positive()]),
        qty: z.number().int().min(1).max(99),
    })).min(1).max(50),
}).superRefine((value, ctx) => {
    if (value.method === 'delivery' && (value.address ?? '').trim().length < 8) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['address'], message: 'Для доставки нужен полный адрес (минимум 8 символов)' });
    }
});

export const orderStatusUpdate = z.object({ status: orderStatus });
export const orderQuery = pageQuery.extend({
    status: orderStatus.optional(),
    mine: z.enum(['true', 'false']).optional(),
});

/* ---------- аутентификация ---------- */
export const registerInput = z.object({
    email: z.string().trim().email().max(160),
    name: z.string().trim().min(2).max(120),
    password: z.string().min(6).max(120),
});
export const loginInput = z.object({
    email: z.string().trim().email().max(160),
    password: z.string().min(6).max(120),
});
export const passwordResetInput = z.object({ email: z.string().trim().email().max(160) });
export const roleUpdate = z.object({ role });

/* ---------- страницы и настройки ---------- */
export const pageCreate = z.object({
    slug,
    title: z.string().trim().min(2).max(160),
    content: z.record(z.unknown()),
});
export const pageUpdate = pageCreate.partial();

export const settingUpdate = z.object({ value: z.unknown() });

/* ---------- общие ---------- */
export const idParam = z.object({ id: z.string().trim().min(1) });
export const slugParam = z.object({ slug: z.string().trim().min(1) });
export const keyParam = z.object({ key: z.string().trim().min(1) });
export const numberParam = z.object({ number: z.string().trim().min(1) });