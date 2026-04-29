import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate';
import * as coffeeChatController from '../controllers/coffeeChat.controller';

const router = Router();

// ─── Google OAuth (no auth required — these are the redirect endpoints) ───────
// Must be defined BEFORE router.use(requireAuth) so unauthenticated redirects work
router.get('/auth/google', coffeeChatController.googleAuthRedirect);
router.get('/auth/google/callback', coffeeChatController.googleAuthCallback);

// ─── Protected coffee chat routes ─────────────────────────────────────────────
router.use(requireAuth);

router.post(
  '/',
  validate(coffeeChatController.createCoffeeChatSchema),
  coffeeChatController.createCoffeeChat,
);
router.get('/', coffeeChatController.listCoffeeChats);
router.patch(
  '/:id/confirm',
  validate(coffeeChatController.confirmCoffeeChatSchema),
  coffeeChatController.confirmCoffeeChat,
);
router.post('/:id/calendar', coffeeChatController.triggerCalendarEvent);

export default router;
