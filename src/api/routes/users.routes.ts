import { Router } from 'express';
import * as users from '../controllers/users.controller.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/', users.index);
router.get('/:id', users.show);
router.put('/:id/role', users.updateRole);
router.delete('/:id', users.remove);

export default router;