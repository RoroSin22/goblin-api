import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.ts';
import { HttpError } from '../../utils/http-error.ts';
import { parse } from '../../utils/validate.ts';
import { meta, skip } from '../../utils/pagination.ts';
import { idParam, reviewCreate, reviewQuery, reviewUpdate } from '../../schemas.ts';
import { canTouch, currentUser } from '../../middleware/auth.ts';

const include = {
    user: { select: { id: true, name: true } },
    book: { select: { id: true, slug: true, title: true } },
};

export async function index(req: Request, res: Response): Promise<void> {
    const q = parse(reviewQuery, req.query);
    const where = {
        ...(q.book ? { book: { OR: [{ slug: q.book }, ...( /^\d+$/.test(q.book) ? [{ id: Number(q.book) }] : [])] } } : {}),
        ...(q.rating ? { rating: q.rating } : {}),
    };

    const [rows, total] = await Promise.all([
        prisma.review.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: skip(q.page, q.limit), take: q.limit }),
        prisma.review.count({ where }),
    ]);

    res.json({ data: rows, meta: meta(total, q.page, q.limit) });
}

export async function show(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParam, req.params);
    const review = await prisma.review.findUnique({ where: { id: Number(id) }, include });
    if (!review) throw HttpError.notFound(`Отзыв ${id} не найден`);
    res.json({ data: review });
}

export async function create(req: Request, res: Response): Promise<void> {
    const input = parse(reviewCreate, req.body);
    const user = currentUser(res);

    const book = await prisma.book.findUnique({ where: { id: input.bookId } });
    if (!book) throw HttpError.unprocessable('Книга не найдена', [{ field: 'bookId', message: 'Такой книги нет' }]);

    const duplicate = await prisma.review.findUnique({
        where: { bookId_userId: { bookId: input.bookId, userId: user.sub } },
    });
    if (duplicate) throw HttpError.conflict('Вы уже оставляли отзыв на эту книгу — измените существующий');

    const review = await prisma.review.create({
        data: { bookId: input.bookId, userId: user.sub, rating: input.rating, text: input.text },
        include,
    });
    res.status(201).json({ data: review });
}

async function owned(id: string) {
    const review = await prisma.review.findUnique({ where: { id: Number(id) } });
    if (!review) throw HttpError.notFound(`Отзыв ${id} не найден`);
    return review;
}

export async function replace(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParam, req.params);
    const review = await owned(id);
    if (!canTouch(res, review.userId)) throw HttpError.forbidden('Можно менять только свои отзывы');
    const input = parse(reviewCreate, req.body);
    const updated = await prisma.review.update({
        where: { id: review.id },
        data: { rating: input.rating, text: input.text },
        include,
    });
    res.json({ data: updated });
}

export async function patch(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParam, req.params);
    const review = await owned(id);
    if (!canTouch(res, review.userId)) throw HttpError.forbidden('Можно менять только свои отзывы');
    const input = parse(reviewUpdate, req.body);
    const updated = await prisma.review.update({ where: { id: review.id }, data: input, include });
    res.json({ data: updated });
}

export async function remove(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParam, req.params);
    const review = await owned(id);
    if (!canTouch(res, review.userId)) throw HttpError.forbidden('Можно удалять только свои отзывы');
    await prisma.review.delete({ where: { id: review.id } });
    res.status(204).end();
}