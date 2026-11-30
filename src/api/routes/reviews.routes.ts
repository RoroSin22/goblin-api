import { Router } from 'express';
import * as reviews from '../controllers/reviews.controller.ts';
import { requireAuth } from '../../middleware/auth.ts';

const router = Router();

router.get('/', reviews.index);
router.head('/', reviews.index);
router.get('/:id', reviews.show);
router.post('/', requireAuth, reviews.create);
router.put('/:id', requireAuth, reviews.replace);
router.patch('/:id', requireAuth, reviews.patch);
router.delete('/:id', requireAuth, reviews.remove);

export default router;