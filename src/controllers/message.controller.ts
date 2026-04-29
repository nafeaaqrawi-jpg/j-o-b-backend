import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as messageService from '../services/message.service';

// ─── Zod schemas ──────────────────────────────────────────────────────────────

export const sendMessageSchema = z.object({
  body: z
    .string()
    .min(1, 'Message body cannot be empty.')
    .max(2000, 'Message body must be under 2000 characters.'),
});

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function getMessages(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const messages = await messageService.getMessages(
      req.params['connectionId'] as string,
      req.user!.userId,
    );
    res.json({ success: true, data: { messages } });
  } catch (err) {
    next(err);
  }
}

export async function sendMessage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof sendMessageSchema>;
    const message = await messageService.sendMessage(
      req.params['connectionId'] as string,
      req.user!.userId,
      input,
    );
    res.status(201).json({ success: true, data: { message } });
  } catch (err) {
    next(err);
  }
}
