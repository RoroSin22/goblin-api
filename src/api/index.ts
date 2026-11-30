import { Router } from 'express';
import { prisma } from '../lib/prisma.ts';
import { config } from '../config/env.ts';
import { crudRouter } from './crud.ts';
import { authorCreate, authorUpdate, genreCreate, genreUpdate, tagCreate, tagUpdate } from '../schemas.ts';
import booksRoutes from './routes/books.routes.ts';
import reviewsRoutes from './routes/reviews.routes.ts';
import ordersRoutes from './routes/orders.routes.ts';
import authRoutes from './routes/auth.routes.ts';
import usersRoutes from './routes/users.routes.ts';
import pagesRoutes from './routes/pages.routes.ts';
import settingsRoutes from './routes/settings.routes.ts';
import { shipping } from './controllers/settings.controller.ts';

const router = Router();

router.get('/', (_req, res) => {
  const p = config.apiPrefix;
  res.json({
    data: {
      name: 'Лавка гоблина API',
      version: 'v2',
      database: 'PostgreSQL + Prisma',
      docs: '/docs',
      openapi: '/openapi.json',
      endpoints: {
        books: `${p}/books`, authors: `${p}/authors`, genres: `${p}/genres`, tags: `${p}/tags`,
        reviews: `${p}/reviews`, orders: `${p}/orders`, pages: `${p}/pages`, settings: `${p}/settings`,
        users: `${p}/users`, login: `${p}/auth/login`, register: `${p}/auth/register`,
        me: `${p}/auth/me`, shipping: `${p}/shop/shipping`, about: `${p}/pages/about`, health: '/health',
      },
    },
  });
});

router.use('/books', booksRoutes);
router.use('/reviews', reviewsRoutes);
router.use('/orders', ordersRoutes);
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/pages', pagesRoutes);
router.use('/settings', settingsRoutes);
router.get('/shop/shipping', shipping);

router.use('/authors', crudRouter({
  delegate: prisma.author as never,
  entity: 'Автор',
  createSchema: authorCreate,
  updateSchema: authorUpdate,
  orderBy: { name: 'asc' },
  include: { _count: { select: { books: true } } },
}));

router.use('/genres', crudRouter({
  delegate: prisma.genre as never,
  entity: 'Жанр',
  createSchema: genreCreate,
  updateSchema: genreUpdate,
  orderBy: { label: 'asc' },
  include: { _count: { select: { books: true } } },
}));

router.use('/tags', crudRouter({
  delegate: prisma.tag as never,
  entity: 'Тег',
  createSchema: tagCreate,
  updateSchema: tagUpdate,
  orderBy: { label: 'asc' },
  include: { _count: { select: { books: true } } },
}));

export default router;