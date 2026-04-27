import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { eq } from 'drizzle-orm';
import { db } from '../lib/db';
import { users, studentProfiles } from '../db/schema';
import { hashPassword, comparePassword } from '../utils/hash';
import { signToken } from '../utils/jwt';
import { AppError } from '../middleware/error.middleware';
import { env } from '../config/env';

// ─── Email transport (singleton) ──────────────────────────────────────────────

const mailer = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
});

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  await mailer.sendMail({ from: env.EMAIL_FROM, to, subject, html });
}

// ─── Token helpers ────────────────────────────────────────────────────────────

function generateNumericToken(): string {
  // Cryptographically secure 6-digit code
  const buf = crypto.randomBytes(3);
  const num = (buf.readUIntBE(0, 3) % 900_000) + 100_000;
  return num.toString();
}

function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

// ─── Register ─────────────────────────────────────────────────────────────────

export async function register(
  email: string,
  plainPassword: string,
  role: 'student' | 'professional',
): Promise<void> {
  const normalizedEmail = email.toLowerCase().trim();

  // Check for existing account — use identical response for enumeration prevention
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    // Deliberate: same message as success path to prevent account enumeration
    return;
  }

  const passwordHash = await hashPassword(plainPassword);
  const userId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const verificationToken = generateNumericToken();
  const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  await db.insert(users).values({
    id: userId,
    email: normalizedEmail,
    password: passwordHash,
    role,
    verified: false,
    verificationToken,
    verificationTokenExpiry,
  });

  if (role === 'student') {
    await db.insert(studentProfiles).values({
      id: profileId,
      userId,
    });
  }

  await sendEmail(
    normalizedEmail,
    'Verify your J-O-B account',
    buildVerificationEmail(verificationToken),
  );
}

// ─── Login ────────────────────────────────────────────────────────────────────

export async function login(
  email: string,
  plainPassword: string,
): Promise<{ token: string; user: { id: string; email: string; role: string } }> {
  const normalizedEmail = email.toLowerCase().trim();

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  // Constant-time comparison to prevent timing attacks
  const dummyHash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
  const passwordValid = user
    ? await comparePassword(plainPassword, user.password)
    : await comparePassword(plainPassword, dummyHash);

  if (!user || !passwordValid) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.verified) {
    throw new AppError(
      'Please verify your email before logging in.',
      403,
      'EMAIL_NOT_VERIFIED',
    );
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role });

  return { token, user: { id: user.id, email: user.email, role: user.role } };
}

// ─── Get current user ─────────────────────────────────────────────────────────

export async function getMe(
  userId: string,
): Promise<{
  user: { id: string; email: string; role: string; createdAt: Date };
  profile: typeof studentProfiles.$inferSelect | null;
}> {
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  let profile: typeof studentProfiles.$inferSelect | null = null;

  if (user.role === 'student') {
    const [p] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId))
      .limit(1);
    profile = p ?? null;
  }

  return { user, profile };
}

// ─── Verify email ─────────────────────────────────────────────────────────────

export async function verifyEmail(token: string): Promise<void> {
  const [user] = await db
    .select({
      id: users.id,
      verificationToken: users.verificationToken,
      verificationTokenExpiry: users.verificationTokenExpiry,
      verified: users.verified,
    })
    .from(users)
    .where(eq(users.verificationToken, token))
    .limit(1);

  if (!user) {
    throw new AppError('Invalid or expired verification code.', 400, 'INVALID_TOKEN');
  }

  if (user.verified) {
    // Already verified — idempotent, just return
    return;
  }

  if (user.verificationTokenExpiry && user.verificationTokenExpiry < new Date()) {
    throw new AppError(
      'Verification code has expired. Please request a new one.',
      400,
      'TOKEN_EXPIRED',
    );
  }

  await db
    .update(users)
    .set({
      verified: true,
      verificationToken: null,
      verificationTokenExpiry: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));
}

// ─── Forgot password ──────────────────────────────────────────────────────────

export async function forgotPassword(email: string): Promise<void> {
  const normalizedEmail = email.toLowerCase().trim();

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  // Always return — never reveal whether the email exists
  if (!user) return;

  const resetToken = generateSecureToken();
  const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db
    .update(users)
    .set({ resetToken, resetTokenExpiry, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await sendEmail(
    normalizedEmail,
    'Reset your J-O-B password',
    buildPasswordResetEmail(resetToken),
  );
}

// ─── Reset password ───────────────────────────────────────────────────────────

export async function resetPassword(token: string, plainPassword: string): Promise<void> {
  const [user] = await db
    .select({
      id: users.id,
      resetToken: users.resetToken,
      resetTokenExpiry: users.resetTokenExpiry,
    })
    .from(users)
    .where(eq(users.resetToken, token))
    .limit(1);

  if (!user) {
    throw new AppError('Invalid or expired reset link.', 400, 'INVALID_TOKEN');
  }

  if (user.resetTokenExpiry && user.resetTokenExpiry < new Date()) {
    throw new AppError(
      'Reset link has expired. Please request a new one.',
      400,
      'TOKEN_EXPIRED',
    );
  }

  const passwordHash = await hashPassword(plainPassword);

  await db
    .update(users)
    .set({
      password: passwordHash,
      resetToken: null,
      resetTokenExpiry: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));
}

// ─── Email templates ─────────────────────────────────────────────────────────

function buildVerificationEmail(code: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f9fafb; padding: 40px 20px;">
  <div style="max-width: 480px; margin: 0 auto; background: #fff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
    <h1 style="color: #111827; font-size: 24px; margin-bottom: 8px;">Welcome to J-O-B</h1>
    <p style="color: #6b7280; margin-bottom: 32px;">Your career starts here. Verify your email to unlock your full profile.</p>
    <div style="text-align: center; margin: 32px 0;">
      <div style="display: inline-block; background: #1d4ed8; color: #fff; font-size: 32px; font-weight: 700; letter-spacing: 8px; padding: 16px 32px; border-radius: 8px;">
        ${code}
      </div>
    </div>
    <p style="color: #6b7280; font-size: 14px;">This code expires in 24 hours. If you did not create a J-O-B account, you can safely ignore this email.</p>
  </div>
</body>
</html>`;
}

function buildPasswordResetEmail(token: string): string {
  const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${token}`;
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f9fafb; padding: 40px 20px;">
  <div style="max-width: 480px; margin: 0 auto; background: #fff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
    <h1 style="color: #111827; font-size: 24px; margin-bottom: 8px;">Reset your password</h1>
    <p style="color: #6b7280; margin-bottom: 32px;">We received a request to reset your J-O-B password. Click the button below to choose a new one.</p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${resetUrl}" style="display: inline-block; background: #1d4ed8; color: #fff; text-decoration: none; font-weight: 600; padding: 14px 32px; border-radius: 8px; font-size: 16px;">
        Reset Password
      </a>
    </div>
    <p style="color: #6b7280; font-size: 14px;">This link expires in 1 hour. If you did not request a password reset, no action is needed.</p>
  </div>
</body>
</html>`;
}
