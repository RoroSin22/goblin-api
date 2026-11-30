import { Router } from 'express';
import * as orders from '../controllers/orders.controller.ts';
import { optionalAuth, requireAdmin, requireAuth } from '../../middleware/auth.ts';

const router = Router();

router.post('/', optionalAuth, orders.create);
router.get('/', requireAuth, orders.index);
router.head('/', requireAuth, orders.index);
router.get('/:number', requireAuth, orders.show);
router.put('/:number/status', requireAuth, requireAdmin, orders.updateStatus);
router.delete('/:number', requireAuth, requireAdmin, orders.remove);

export default router;