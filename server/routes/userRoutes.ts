import { Router } from 'express';
import {
  changePassword,
  getProfile,
  updateProfile,
} from '../controllers/userController.ts';
import { requireAuth } from '../middleware/authMiddleware.ts';

const router = Router();

router.use(requireAuth);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/password', changePassword);

export default router;
