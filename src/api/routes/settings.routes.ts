import { Router } from 'express';
import * as settings from '../controllers/settings.controller.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';

const router = Router();

router.get('/', settings.index);
router.get('/:key', settings.show);
router.put('/:key', requireAuth, requireAdmin, settings.update);
router.delete('/:key', requireAuth, requireAdmin, settings.remove);

export default router;