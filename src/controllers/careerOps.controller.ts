import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as careerOpsService from '../services/careerOps.service';

// ─── Zod schemas ──────────────────────────────────────────────────────────────

export const rateJobSchema = z.object({
  description: z
    .string()
    .min(50, 'Job description must be at least 50 characters.')
    .max(10000, 'Job description must be under 10,000 characters.'),
});

export const generateResumeSchema = z.object({
  description: z
    .string()
    .min(50, 'Job description must be at least 50 characters.')
    .max(10000, 'Job description must be under 10,000 characters.'),
  jobTitle: z.string().min(2).max(200),
  company: z.string().min(1).max(200),
});

export const createApplicationSchema = z.object({
  title: z.string().min(2, 'Job title is required.').max(200),
  company: z.string().min(1, 'Company is required.').max(200),
  url: z.string().url('Must be a valid URL.').optional(),
  description: z.string().min(10, 'Description is required.').max(10000),
  atsType: z.enum(['workday', 'greenhouse', 'lever', 'other']),
});

export const updateApplicationSchema = z
  .object({
    status: z
      .enum(['saved', 'applying', 'submitted', 'interviewing', 'offered', 'rejected'])
      .optional(),
    notes: z.string().max(5000).optional(),
    matchScore: z.number().int().min(0).max(100).optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.notes !== undefined ||
      data.matchScore !== undefined,
    { message: 'At least one field (status, notes, matchScore) must be provided.' },
  );

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function rateJob(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof rateJobSchema>;
    const result = await careerOpsService.rateJob(req.user!.userId, input);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function generateResume(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof generateResumeSchema>;
    const result = await careerOpsService.generateResume(req.user!.userId, input);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function listApplications(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const applications = await careerOpsService.listApplications(req.user!.userId);
    res.json({ success: true, data: { applications } });
  } catch (err) {
    next(err);
  }
}

export async function createApplication(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof createApplicationSchema>;
    const result = await careerOpsService.createApplication(req.user!.userId, input);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function updateApplication(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof updateApplicationSchema>;
    const application = await careerOpsService.updateApplication(
      req.params['id'] as string,
      req.user!.userId,
      input,
    );
    res.json({ success: true, data: { application } });
  } catch (err) {
    next(err);
  }
}

export async function deleteApplication(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await careerOpsService.deleteApplication(
      req.params['id'] as string,
      req.user!.userId,
    );
    res.json({
      success: true,
      data: { message: 'Application and job posting deleted.' },
    });
  } catch (err) {
    next(err);
  }
}
