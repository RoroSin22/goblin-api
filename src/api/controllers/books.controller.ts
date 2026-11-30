import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.ts';
import { HttpError } from '../../utils/http-error.ts';
import { idOrSlug, parse } from '../..//utils/validate.ts';
import { meta, skip } from '../../utils/pagination.ts';
import { bookCreate, bookQuery, bookUpdate, idParam } from '../../schemas.ts';

const include = {
  author: true,
  genre: true,
  tags: { include: { tag: true } },
  reviews: { select: { rating: true } },
} satisfies Prisma.BookInclude;

type BookRow = Prisma.BookGetPayload<{ include: typeof include }>;

interface BookDto {
  id: string;
  numericId: number;
  slug: string;
  title: string;
  author: string;
  authorId: number;
  genre: string;
  genreSlug: string;
  genreId: number;
  price: number;
  year: number;
  pages: number;
  inStock: number;
  cover: string;
  description: string;
  tags: string[];
  rating: number | null;
  reviewsCount: number;
}

const toDto = (book: BookRow): BookDto => {
  const ratings = book.reviews.map((r) => r.rating);
  return {
    id: book.slug,
    numericId: book.id,
    slug: book.slug,
    title: book.title,
    author: book.author.name,
    authorId: book.authorId,
    genre: book.genre.label,
    genreSlug: book.genre.slug,
    genreId: book.genreId,
    price: book.price,
    year: book.year,
    pages: book.pages,
    inStock: book.inStock,
    cover: book.cover,
    description: book.description,
    tags: book.tags.map((t) => t.tag.slug),
    rating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
    reviewsCount: ratings.length,
  };
};

const ORDER: Record<string, Prisma.BookOrderByWithRelationInput> = {
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  title: { title: 'asc' },
  year: { year: 'asc' },
  newest: { createdAt: 'desc' },
};

function buildWhere(query: Prisma.BookWhereInput & Record<string, unknown>): Prisma.BookWhereInput {
  return query;
}

export async function index(req: Request, res: Response): Promise<void> {
  const q = parse(bookQuery, req.query);

  const where = buildWhere({
    ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { description: { contains: q.q, mode: 'insensitive' } }, { author: { name: { contains: q.q, mode: 'insensitive' } } }] } : {}),
    ...(q.genre ? { genre: { slug: q.genre } } : {}),
    ...(q.authorId ? { authorId: q.authorId } : {}),
    ...(q.tag ? { tags: { some: { tag: { slug: q.tag } } } } : {}),
    ...(q.inStock ? { inStock: q.inStock === 'true' ? { gt: 0 } : { equals: 0 } } : {}),
    ...(q.minPrice !== undefined || q.maxPrice !== undefined
        ? { price: { ...(q.minPrice !== undefined ? { gte: q.minPrice } : {}), ...(q.maxPrice !== undefined ? { lte: q.maxPrice } : {}) } }
        : {}),
  });

  const [rows, total] = await Promise.all([
    prisma.book.findMany({ where, include, orderBy: ORDER[q.sort], skip: skip(q.page, q.limit), take: q.limit }),
    prisma.book.count({ where }),
  ]);

  res.json({
    data: rows.map(toDto),
    meta: { ...meta(total, q.page, q.limit), filters: { q: q.q ?? null, genre: q.genre ?? null, tag: q.tag ?? null, sort: q.sort } },
  });
}

export async function head(_req: Request, res: Response): Promise<void> {
  const total = await prisma.book.count();
  res.set('X-Total-Count', String(total)).status(200).end();
}

export async function show(req: Request, res: Response): Promise<void> {
  const { id } = parse(idParam, req.params);
  const book = await prisma.book.findUnique({ where: idOrSlug(id), include });
  if (!book) throw HttpError.notFound(`Книга «${id}» не найдена`);
  res.json({ data: toDto(book) });
}

export async function stats(_req: Request, res: Response): Promise<void> {
  const [titles, aggregate, stock] = await Promise.all([
    prisma.book.count(),
    prisma.book.aggregate({ _min: { price: true }, _max: { price: true }, _avg: { price: true } }),
    prisma.book.aggregate({ _sum: { inStock: true } }),
  ]);
  res.json({
    data: {
      titles,
      copies: stock._sum.inStock ?? 0,
      minPrice: aggregate._min.price ?? 0,
      maxPrice: aggregate._max.price ?? 0,
      avgPrice: Math.round(aggregate._avg.price ?? 0),
    },
  });
}

async function tagIds(slugs: string[]): Promise<number[]> {
  if (slugs.length === 0) return [];
  const tags = await prisma.tag.findMany({ where: { slug: { in: slugs } } });
  const missing = slugs.filter((s) => !tags.some((t) => t.slug === s));
  if (missing.length) throw HttpError.unprocessable('Неизвестные теги', missing.map((m) => ({ field: 'tags', message: `Тег «${m}» не найден` })));
  return tags.map((t) => t.id);
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = parse(bookCreate, req.body);
  const ids = await tagIds(input.tags);

  const book = await prisma.book.create({
    data: {
      slug: input.slug, title: input.title, price: input.price, year: input.year,
      pages: input.pages, inStock: input.inStock, description: input.description,
      cover: input.cover ?? `/images/cover-${input.slug}.svg`,
      authorId: input.authorId, genreId: input.genreId,
      tags: { create: ids.map((tagId) => ({ tagId })) },
    },
    include,
  });

  res.status(201).location(`/api/v1/books/${book.slug}`).json({ data: toDto(book) });
}

export async function replace(req: Request, res: Response): Promise<void> {
  const { id } = parse(idParam, req.params);
  const input = parse(bookCreate, req.body);
  const existing = await prisma.book.findUnique({ where: idOrSlug(id) });
  if (!existing) throw HttpError.notFound(`Книга «${id}» не найдена`);
  const ids = await tagIds(input.tags);

  const book = await prisma.$transaction(async (tx) => {
    await tx.bookTag.deleteMany({ where: { bookId: existing.id } });
    return tx.book.update({
      where: { id: existing.id },
      data: {
        slug: input.slug, title: input.title, price: input.price, year: input.year,
        pages: input.pages, inStock: input.inStock, description: input.description,
        cover: input.cover ?? `/images/cover-${input.slug}.svg`,
        authorId: input.authorId, genreId: input.genreId,
        tags: { create: ids.map((tagId) => ({ tagId })) },
      },
      include,
    });
  });

  res.json({ data: toDto(book) });
}

export async function patch(req: Request, res: Response): Promise<void> {
  const { id } = parse(idParam, req.params);
  const input = parse(bookUpdate, req.body);
  const existing = await prisma.book.findUnique({ where: idOrSlug(id) });
  if (!existing) throw HttpError.notFound(`Книга «${id}» не найдена`);

  const { tags, ...rest } = input;
  const ids = tags ? await tagIds(tags) : null;

  const book = await prisma.$transaction(async (tx) => {
    if (ids) await tx.bookTag.deleteMany({ where: { bookId: existing.id } });
    return tx.book.update({
      where: { id: existing.id },
      data: { ...rest, ...(ids ? { tags: { create: ids.map((tagId) => ({ tagId })) } } : {}) },
      include,
    });
  });

  res.json({ data: toDto(book) });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { id } = parse(idParam, req.params);
  const existing = await prisma.book.findUnique({ where: idOrSlug(id) });
  if (!existing) throw HttpError.notFound(`Книга «${id}» не найдена`);
  await prisma.book.delete({ where: { id: existing.id } });
  res.status(204).end();
}
