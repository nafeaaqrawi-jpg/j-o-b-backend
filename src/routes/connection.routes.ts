import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate';
import * as connectionController from '../controllers/connection.controller';

const router = Router();

// All connection routes require authentication
router.use(requireAuth);

router.post('/', validate(connectionController.createConnectionSchema), connectionController.createConnection);
router.get('/', connectionController.listConnections);
router.patch('/:id/accept', connectionController.acceptConnection);
router.patch('/:id/decline', connectionController.declineConnection);

export default router;
