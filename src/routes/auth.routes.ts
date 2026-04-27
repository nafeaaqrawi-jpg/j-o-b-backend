import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middleware/validate';
import { requireAuth } from '../middleware/auth.middleware';
import * as authController from '../controllers/auth.controller';

const router = Router();

// 5 requests per 15 minutes per IP — protects register against enumeration attacks
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many registration attempts. Please try again in 15 minutes.',
    code: 'RATE_LIMITED',
  },
});

// 10 requests per 15 minutes per IP — allows for normal login retry behaviour
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many login attempts. Please try again in 15 minutes.',
    code: 'RATE_LIMITED',
  },
});

// General auth limiter for password reset flows
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests. Please try again in 15 minutes.',
    code: 'RATE_LIMITED',
  },
});

router.post(
  '/register',
  registerLimiter,
  validate(authController.registerSchema),
  authController.register,
);

router.post(
  '/login',
  loginLimiter,
  validate(authController.loginSchema),
  authController.login,
);

router.post('/logout', authController.logout);

router.get('/me', requireAuth, authController.me);

router.post(
  '/verify-email',
  authLimiter,
  validate(authController.verifyEmailSchema),
  authController.verifyEmail,
);

router.post(
  '/forgot-password',
  authLimiter,
  validate(authController.forgotPasswordSchema),
  authController.forgotPassword,
);

router.post(
  '/reset-password',
  authLimiter,
  validate(authController.resetPasswordSchema),
  authController.resetPassword,
);

export default router;
