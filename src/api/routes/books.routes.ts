import { Router } from 'express';
import * as books from '../controllers/books.controller.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';

const router = Router();

router.get('/', books.index);
router.head('/', books.head);
router.get('/stats', books.stats);
router.get('/:id', books.show);
router.head('/:id', books.show);
router.post('/', requireAuth, requireAdmin, books.create);
router.put('/:id', requireAuth, requireAdmin, books.replace);
router.patch('/:id', requireAuth, requireAdmin, books.patch);
router.delete('/:id', requireAuth, requireAdmin, books.remove);

export default router;