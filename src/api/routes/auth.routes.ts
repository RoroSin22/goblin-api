import { Router } from 'express';
import * as auth from '../controllers/auth.controller.ts';
import { requireAuth } from '../../middleware/auth.ts';

const router = Router();

router.post('/register', auth.register);
router.post('/login', auth.login);
router.post('/password-reset', auth.passwordReset);
router.get('/me', requireAuth, auth.me);

export default router;