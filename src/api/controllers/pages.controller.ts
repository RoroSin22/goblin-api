import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.ts';
import { HttpError } from '../../utils/http-error.ts';
import { parse } from '../../utils/validate.ts';
import { meta, pageQuery, skip } from '../../utils/pagination.ts';
import { pageCreate, pageUpdate, slugParam } from '../../schemas.ts';

export async function index(req: Request, res: Response): Promise<void> {
    const { page, limit } = parse(pageQuery, req.query);
    const [data, total] = await Promise.all([
        prisma.page.findMany({ orderBy: { slug: 'asc' }, skip: skip(page, limit), take: limit }),
        prisma.page.count(),
    ]);
    res.json({ data, meta: meta(total, page, limit) });
}

export async function show(req: Request, res: Response): Promise<void> {
    const { slug } = parse(slugParam, req.params);
    const page_ = await prisma.page.findUnique({ where: { slug } });
    if (!page_) throw HttpError.notFound(`Страница «${slug}» не найдена`);
    res.json({ data: page_ });
}

export async function create(req: Request, res: Response): Promise<void> {
    const input = parse(pageCreate, req.body);
    const created = await prisma.page.create({
        data: { slug: input.slug, title: input.title, content: input.content as Prisma.InputJsonValue },
    });
    res.status(201).json({ data: created });
}

export async function replace(req: Request, res: Response): Promise<void> {
    const { slug } = parse(slugParam, req.params);
    const input = parse(pageCreate, req.body);
    const updated = await prisma.page.update({
        where: { slug },
        data: { slug: input.slug, title: input.title, content: input.content as Prisma.InputJsonValue },
    });
    res.json({ data: updated });
}

export async function patch(req: Request, res: Response): Promise<void> {
    const { slug } = parse(slugParam, req.params);
    const { content, ...rest } = parse(pageUpdate, req.body);

    const data: Prisma.PageUpdateInput = {
        ...rest,
        ...(content !== undefined ? { content: content as Prisma.InputJsonValue } : {}),
    };

    const updated = await prisma.page.update({ where: { slug }, data });
    res.json({ data: updated });
}

export async function remove(req: Request, res: Response): Promise<void> {
    const { slug } = parse(slugParam, req.params);
    await prisma.page.delete({ where: { slug } });
    res.status(204).end();
}