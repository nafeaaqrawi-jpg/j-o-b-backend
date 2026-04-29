import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate';
import * as messageController from '../controllers/message.controller';

const router = Router();

// All message routes require authentication
router.use(requireAuth);

router.get('/:connectionId', messageController.getMessages);
router.post(
  '/:connectionId',
  validate(messageController.sendMessageSchema),
  messageController.sendMessage,
);

export default router;
