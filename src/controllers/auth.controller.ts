import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import * as authService from '../services/auth.service';

// ─── Zod schemas (exported for use in route-level validation middleware) ───────

export const registerSchema = z.object({
  email: z.string().email('A valid email address is required.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password cannot exceed 72 characters.'),
  role: z.enum(['student', 'professional'], {
    errorMap: () => ({ message: "Role must be 'student' or 'professional'." }),
  }),
});

export const loginSchema = z.object({
  email: z.string().email('A valid email address is required.'),
  password: z.string().min(1, 'Password is required.'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification code is required.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('A valid email address is required.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password cannot exceed 72 characters.'),
});

// ─── Cookie config ────────────────────────────────────────────────────────────

function cookieOptions() {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  };
}

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password, role } = req.body as z.infer<typeof registerSchema>;
    await authService.register(email, password, role);
    res.status(201).json({
      success: true,
      data: { message: 'Verification email sent. Please check your inbox.' },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const { token, user } = await authService.login(email, password);

    res.cookie('token', token, cookieOptions());
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.clearCookie('token', {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  });
  res.json({ success: true, data: { message: 'Logged out successfully.' } });
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const result = await authService.getMe(userId);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token } = req.body as z.infer<typeof verifyEmailSchema>;
    await authService.verifyEmail(token);
    res.json({ success: true, data: { message: 'Email verified. You can now log in.' } });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
    await authService.forgotPassword(email);
    // Always 200 — never leak whether the email exists
    res.json({
      success: true,
      data: { message: 'If that email is registered, you will receive a reset link shortly.' },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { token, password } = req.body as z.infer<typeof resetPasswordSchema>;
    await authService.resetPassword(token, password);
    res.json({ success: true, data: { message: 'Password reset successfully. Please log in.' } });
  } catch (err) {
    next(err);
  }
}
