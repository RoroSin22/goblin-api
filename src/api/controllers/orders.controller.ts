import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.ts';
import { HttpError } from '../../utils/http-error.ts';
import { parse } from '../../utils/validate.ts';
import { meta, skip } from '../../utils/pagination.ts';
import { numberParam, orderCreate, orderQuery, orderStatusUpdate } from '../../schemas.ts';
import { canTouch, currentUser, optionalUser } from '../../middleware/auth.ts';
import { calcShipping, DEFAULT_SHIPPING, isShippingRules, type ShippingRules } from '../../utils/shipping.ts';
import { config } from '../../config/env.ts';

const include = { items: true, user: { select: { id: true, name: true, email: true } } };

export async function shippingRules(): Promise<ShippingRules> {
  const setting = await prisma.setting.findUnique({ where: { key: 'shipping' } });
  return isShippingRules(setting?.value) ? setting.value : DEFAULT_SHIPPING;
}

function nextNumber(): string {
  return `GB-${Math.floor(100000 + Math.random() * 900000)}`;
}

export async function index(req: Request, res: Response): Promise<void> {
  const q = parse(orderQuery, req.query);
  const user = currentUser(res);
  const onlyMine = user.role !== 'ADMIN' || q.mine === 'true';

  const where = {
    ...(onlyMine ? { userId: user.sub } : {}),
    ...(q.status ? { status: q.status } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.order.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: skip(q.page, q.limit), take: q.limit }),
    prisma.order.count({ where }),
  ]);

  res.json({ data: rows, meta: meta(total, q.page, q.limit) });
}

export async function show(req: Request, res: Response): Promise<void> {
  const { number } = parse(numberParam, req.params);
  const order = await prisma.order.findUnique({ where: { number }, include });
  if (!order) throw HttpError.notFound(`Заказ «${number}» не найден`);
  if (!canTouch(res, order.userId)) throw HttpError.forbidden('Это чужой заказ');
  res.json({ data: order });
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = parse(orderCreate, req.body);
  const rules = await shippingRules();
  const user = optionalUser(res);

  const ids = input.items.map((item) => item.id);
  const books = await prisma.book.findMany({
    where: { OR: ids.map((id) => (typeof id === 'number' ? { id } : { slug: id })) },
  });

  const errors: { field: string; message: string }[] = [];
  const lines = input.items.map((item, i) => {
    const book = books.find((b) => b.id === item.id || b.slug === item.id);
    if (!book) {
      errors.push({ field: `items[${i}].id`, message: `Книга «${item.id}» не найдена` });
      return null;
    }
    if (book.inStock < item.qty) {
      errors.push({ field: `items[${i}].qty`, message: `«${book.title}»: на складе ${book.inStock} шт.` });
    }
    return { book, qty: item.qty };
  });

  if (errors.length) throw HttpError.unprocessable('Проверьте состав заказа', errors);

  const items = lines.flatMap((line) =>
      line ? [{ bookId: line.book.id, title: line.book.title, price: line.book.price, qty: line.qty, sum: line.book.price * line.qty }] : []
  );
  const subtotal = items.reduce((sum, item) => sum + item.sum, 0);
  const shipping = calcShipping(input.method, subtotal, rules);

  const order = await prisma.$transaction(async (tx) => {
    for (const line of lines) {
      if (!line) continue;
      const updated = await tx.book.updateMany({
        where: { id: line.book.id, inStock: { gte: line.qty } },
        data: { inStock: { decrement: line.qty } },
      });
      if (updated.count === 0) throw HttpError.conflict(`«${line.book.title}» закончилась, пока вы оформляли заказ`);
    }

    let number = nextNumber();
    while (await tx.order.findUnique({ where: { number } })) number = nextNumber();

    return tx.order.create({
      data: {
        number,
        status: 'accepted',
        userId: user?.sub ?? null,
        customerName: input.customer.name,
        customerPhone: input.customer.phone,
        customerEmail: input.customer.email,
        method: input.method,
        payment: input.payment,
        address: input.method === 'delivery' ? (input.address ?? '').trim() : null,
        comment: input.comment ?? null,
        subtotal,
        shipping,
        total: subtotal + shipping,
        items: { create: items },
      },
      include,
    });
  });

  res.status(201).location(`${config.apiPrefix}/orders/${order.number}`).json({ data: order });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const { number } = parse(numberParam, req.params);
  const { status } = parse(orderStatusUpdate, req.body);

  const order = await prisma.order.findUnique({ where: { number }, include: { items: true } });
  if (!order) throw HttpError.notFound(`Заказ «${number}» не найден`);

  const updated = await prisma.$transaction(async (tx) => {
    if (status === 'cancelled' && order.status !== 'cancelled') {
      for (const item of order.items) {
        if (item.bookId) await tx.book.update({ where: { id: item.bookId }, data: { inStock: { increment: item.qty } } });
      }
    }
    return tx.order.update({ where: { id: order.id }, data: { status }, include });
  });

  res.json({ data: updated });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { number } = parse(numberParam, req.params);
  const order = await prisma.order.findUnique({ where: { number } });
  if (!order) throw HttpError.notFound(`Заказ «${number}» не найден`);
  await prisma.order.delete({ where: { id: order.id } });
  res.status(204).end();
}