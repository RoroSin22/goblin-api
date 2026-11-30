import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.ts';
import { HttpError } from '../../utils/http-error.ts';
import { parse } from '../../utils/validate.ts';
import { keyParam, settingUpdate } from '../../schemas.ts';
import { DEFAULT_SHIPPING, isShippingRules } from '../../utils/shipping.ts';

export async function index(_req: Request, res: Response): Promise<void> {
    const rows = await prisma.setting.findMany({ orderBy: { key: 'asc' } });
    res.json({ data: rows, meta: { total: rows.length } });
}

export async function show(req: Request, res: Response): Promise<void> {
    const { key } = parse(keyParam, req.params);
    const setting = await prisma.setting.findUnique({ where: { key } });
    if (!setting) throw HttpError.notFound(`Настройка «${key}» не найдена`);
    res.json({ data: setting });
}

export async function shipping(_req: Request, res: Response): Promise<void> {
    const setting = await prisma.setting.findUnique({ where: { key: 'shipping' } });
    const rules = isShippingRules(setting?.value) ? setting.value : DEFAULT_SHIPPING;
    res.json({
        data: {
            ...rules,
            methods: [
                { code: 'pickup', label: 'Самовывоз из лавки', price: 0 },
                { code: 'delivery', label: 'Доставка по России', price: rules.cost },
            ],
            payments: [
                { code: 'card', label: 'Картой онлайн' },
                { code: 'cash', label: 'При получении' },
            ],
        },
    });
}

export async function update(req: Request, res: Response): Promise<void> {
    const { key } = parse(keyParam, req.params);
    const { value } = parse(settingUpdate, req.body);

    if (key === 'shipping' && !isShippingRules(value)) {
        throw HttpError.unprocessable('Некорректные правила доставки', [
            { field: 'value', message: 'Ожидается { freeFrom, cost, dispatchDays } — неотрицательные числа' },
        ]);
    }

    const saved = await prisma.setting.upsert({
        where: { key },
        update: { value: value as Prisma.InputJsonValue },
        create: { key, value: value as Prisma.InputJsonValue },
    });
    res.json({ data: saved });
}

export async function remove(req: Request, res: Response): Promise<void> {
    const { key } = parse(keyParam, req.params);
    await prisma.setting.delete({ where: { key } });
    res.status(204).end();
}