import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.ts';
import { HttpError } from '../../utils/http-error.ts';
import { parse } from '../../utils/validate.ts';
import { meta, pageQuery, skip } from '../../utils/pagination.ts';
import { idParam, roleUpdate } from '../../schemas.ts';
import { currentUser } from '../../middleware/auth.ts';

const select = { id: true, email: true, name: true, role: true, createdAt: true, _count: { select: { orders: true, reviews: true } } };

export async function index(req: Request, res: Response): Promise<void> {
    const { page, limit } = parse(pageQuery, req.query);
    const [data, total] = await Promise.all([
        prisma.user.findMany({ select, orderBy: { id: 'asc' }, skip: skip(page, limit), take: limit }),
        prisma.user.count(),
    ]);
    res.json({ data, meta: meta(total, page, limit) });
}

export async function show(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParam, req.params);
    const user = await prisma.user.findUnique({ where: { id: Number(id) }, select });
    if (!user) throw HttpError.notFound(`Пользователь ${id} не найден`);
    res.json({ data: user });
}

export async function updateRole(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParam, req.params);
    const { role } = parse(roleUpdate, req.body);
    if (Number(id) === currentUser(res).sub) throw HttpError.badRequest('Нельзя менять роль самому себе');
    const user = await prisma.user.update({ where: { id: Number(id) }, data: { role }, select });
    res.json({ data: user });
}

export async function remove(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParam, req.params);
    if (Number(id) === currentUser(res).sub) throw HttpError.badRequest('Нельзя удалить самого себя');
    await prisma.user.delete({ where: { id: Number(id) } });
    res.status(204).end();
}