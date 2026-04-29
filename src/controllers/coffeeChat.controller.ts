import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as coffeeChatService from '../services/coffeeChat.service';
import { env } from '../config/env';

// ─── Zod schemas ──────────────────────────────────────────────────────────────

export const createCoffeeChatSchema = z.object({
  connectionId: z.string().uuid('connectionId must be a valid UUID.'),
  proposedTimes: z
    .array(z.string().datetime({ message: 'Each proposed time must be a valid ISO datetime.' }))
    .min(1, 'At least one proposed time is required.')
    .max(5, 'You may propose at most 5 times.'),
  note: z.string().max(500).optional(),
});

export const confirmCoffeeChatSchema = z.object({
  confirmedTime: z.string().datetime({ message: 'confirmedTime must be a valid ISO datetime.' }),
});

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function createCoffeeChat(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof createCoffeeChatSchema>;
    const coffeeChat = await coffeeChatService.createCoffeeChat(req.user!.userId, input);
    res.status(201).json({ success: true, data: { coffeeChat } });
  } catch (err) {
    next(err);
  }
}

export async function listCoffeeChats(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const coffeeChats = await coffeeChatService.listCoffeeChats(req.user!.userId);
    res.json({ success: true, data: { coffeeChats } });
  } catch (err) {
    next(err);
  }
}

export async function confirmCoffeeChat(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof confirmCoffeeChatSchema>;
    const coffeeChat = await coffeeChatService.confirmCoffeeChat(
      req.params['id'] as string,
      req.user!.userId,
      input,
    );
    res.json({ success: true, data: { coffeeChat } });
  } catch (err) {
    next(err);
  }
}

export async function triggerCalendarEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Re-fetch the chat and attempt calendar event creation
    const { id } = req.params as { id: string };

    // We import db directly here for a targeted fetch
    const { db } = await import('../lib/db');
    const { coffeeChats } = await import('../db/schema');
    const { eq } = await import('drizzle-orm');

    const [chat] = await db
      .select()
      .from(coffeeChats)
      .where(eq(coffeeChats.id, id))
      .limit(1);

    if (!chat) {
      res.status(404).json({
        success: false,
        error: 'Coffee chat not found.',
        code: 'NOT_FOUND',
      });
      return;
    }

    if (chat.status !== 'confirmed') {
      res.status(409).json({
        success: false,
        error: 'Calendar events can only be created for confirmed coffee chats.',
        code: 'INVALID_STATUS',
      });
      return;
    }

    const updated = await coffeeChatService.createCalendarEventForChat(
      chat,
      req.user!.userId,
    );

    res.json({ success: true, data: { coffeeChat: updated ?? chat } });
  } catch (err) {
    next(err);
  }
}

export async function googleAuthRedirect(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      res.status(501).json({
        success: false,
        error: 'Google Calendar integration is not configured.',
        code: 'NOT_CONFIGURED',
      });
      return;
    }

    const authUrl = coffeeChatService.getGoogleAuthUrl();
    res.redirect(authUrl);
  } catch (err) {
    next(err);
  }
}

export async function googleAuthCallback(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const code = req.query['code'] as string | undefined;

    if (!code) {
      res.status(400).json({
        success: false,
        error: 'No authorization code provided.',
        code: 'MISSING_CODE',
      });
      return;
    }

    const tokens = await coffeeChatService.exchangeGoogleCode(code);

    // In a production system, store the refresh token securely per-user.
    // For now, redirect to frontend with success indicator.
    console.info('[Google OAuth] Tokens obtained:', {
      hasAccessToken: Boolean(tokens.accessToken),
      hasRefreshToken: Boolean(tokens.refreshToken),
    });

    res.redirect(`${env.FRONTEND_URL}/settings?google=connected`);
  } catch (err) {
    next(err);
  }
}
