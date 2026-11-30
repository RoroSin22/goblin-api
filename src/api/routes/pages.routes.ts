import { Router } from 'express';
import * as pages from '../controllers/pages.controller.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';

const router = Router();

router.get('/', pages.index);
router.get('/:slug', pages.show);
router.head('/:slug', pages.show);
router.post('/', requireAuth, requireAdmin, pages.create);
router.put('/:slug', requireAuth, requireAdmin, pages.replace);
router.patch('/:slug', requireAuth, requireAdmin, pages.patch);
router.delete('/:slug', requireAuth, requireAdmin, pages.remove);

export default router;