import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import * as directoryController from '../controllers/directory.controller';

const router = Router();

// All directory routes require authentication
router.use(requireAuth);

router.get('/professionals', directoryController.listProfessionals);
router.get('/professionals/:id', directoryController.getProfessionalById);
router.get('/companies', directoryController.listCompanies);

export default router;
