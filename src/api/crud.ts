import { Router } from 'express';
import type { z } from 'zod';
import { HttpError } from '../utils/http-error.ts';
import { parse } from '../utils/validate.ts';
import { meta, pageQuery, skip } from '../utils/pagination.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { idParam } from '../schemas.ts';

interface Delegate {
    findMany(args: unknown): Promise<unknown[]>;
    count(args: unknown): Promise<number>;
    findUnique(args: unknown): Promise<unknown | null>;
    create(args: unknown): Promise<unknown>;
    update(args: unknown): Promise<unknown>;
    delete(args: unknown): Promise<unknown>;
}

export interface CrudOptions {
    delegate: Delegate;
    entity: string;
    createSchema: z.ZodType<Record<string, unknown>>;
    updateSchema: z.ZodType<Record<string, unknown>>;
    orderBy?: Record<string, 'asc' | 'desc'>;
    include?: Record<string, unknown>;
}

/**
 * Полный REST-цикл для справочников: HEAD/GET список, GET одна,
 * POST создание, PUT замена, PATCH частичное изменение, DELETE удаление.
 */
export function crudRouter(options: CrudOptions): Router {
    const { delegate, entity, createSchema, updateSchema, orderBy = { id: 'asc' }, include } = options;
    const router = Router();

    const list = async (query: unknown): Promise<{ data: unknown[]; total: number }> => {
        const { page, limit } = parse(pageQuery, query);
        const [data, total] = await Promise.all([
            delegate.findMany({ skip: skip(page, limit), take: limit, orderBy, include }),
            delegate.count({}),
        ]);
        return { data, total };
    };

    router.get('/', async (req, res) => {
        const { page, limit } = parse(pageQuery, req.query);
        const { data, total } = await list(req.query);
        res.json({ data, meta: meta(total, page, limit) });
    });

    router.head('/', async (req, res) => {
        const { total } = await list(req.query);
        res.set('X-Total-Count', String(total)).status(200).end();
    });

    router.get('/:id', async (req, res) => {
        const { id } = parse(idParam, req.params);
        const found = await delegate.findUnique({ where: { id: Number(id) }, include });
        if (!found) throw HttpError.notFound(`${entity} с id ${id} не найден`);
        res.json({ data: found });
    });

    router.post('/', requireAuth, requireAdmin, async (req, res) => {
        const data = parse(createSchema, req.body);
        const created = await delegate.create({ data, include });
        res.status(201).json({ data: created });
    });

    router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
        const { id } = parse(idParam, req.params);
        const data = parse(createSchema, req.body);
        const updated = await delegate.update({ where: { id: Number(id) }, data, include });
        res.json({ data: updated });
    });

    router.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
        const { id } = parse(idParam, req.params);
        const data = parse(updateSchema, req.body);
        const updated = await delegate.update({ where: { id: Number(id) }, data, include });
        res.json({ data: updated });
    });

    router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
        const { id } = parse(idParam, req.params);
        await delegate.delete({ where: { id: Number(id) } });
        res.status(204).end();
    });

    return router;
}