import { Router } from 'express';
import {
  createProject,
  deleteProject,
  getProjects,
} from '../controllers/projectController.ts';
import { requireAuth } from '../middleware/authMiddleware.ts';

const router = Router();

router.use(requireAuth);

router.get('/', getProjects);
router.post('/', createProject);
router.delete('/:id', deleteProject);

export default router;
