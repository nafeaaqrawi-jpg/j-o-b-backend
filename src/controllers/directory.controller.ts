import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as directoryService from '../services/directory.service';

// ─── Query schemas ────────────────────────────────────────────────────────────

export const listProfessionalsQuerySchema = z.object({
  search: z.string().max(200).optional(),
  industry: z.enum(['finance', 'tech', 'consulting', 'other']).optional(),
  firm: z.string().max(200).optional(),
  alumni: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function listProfessionals(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listProfessionalsQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(422).json({
        success: false,
        error: 'Invalid query parameters.',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await directoryService.listProfessionals(parsed.data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getProfessionalById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const professional = await directoryService.getProfessionalById(
      req.params['id'] as string,
    );
    res.json({ success: true, data: { professional } });
  } catch (err) {
    next(err);
  }
}

export async function listCompanies(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const companies = await directoryService.listCompanies();
    res.json({ success: true, data: { companies } });
  } catch (err) {
    next(err);
  }
}
