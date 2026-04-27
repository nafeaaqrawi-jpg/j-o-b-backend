import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as studentService from '../services/student.service';

// ─── Zod schemas ──────────────────────────────────────────────────────────────

export const updateProfileSchema = z
  .object({
    firstName: z.string().min(1).max(100).optional(),
    lastName: z.string().min(1).max(100).optional(),
    school: z.string().min(1).max(200).optional(),
    degree: z.string().min(1).max(100).optional(),
    major: z.string().min(1).max(200).optional(),
    gradYear: z.number().int().min(2000).max(2040).optional(),
    gpa: z
      .string()
      .regex(/^\d(\.\d{1,2})?$/, 'GPA must be a number like 3.85')
      .optional(),
    bio: z.string().max(1000).optional(),
    headshotUrl: z.string().url('Must be a valid URL.').optional(),
    resumeUrl: z.string().url('Must be a valid URL.').optional(),
    linkedinUrl: z.string().url('Must be a valid URL.').optional(),
    careerInterests: z.array(z.string().min(1)).max(10).optional(),
    skills: z.array(z.string().min(1)).max(30).optional(),
  })
  .strict();

export const addEducationSchema = z.object({
  school: z.string().min(1, 'School is required.').max(200),
  degree: z.string().min(1, 'Degree is required.').max(100),
  major: z.string().min(1, 'Major is required.').max(200),
  startYear: z.number().int().min(1990).max(2040),
  endYear: z.number().int().min(1990).max(2040).optional(),
  gpa: z
    .string()
    .regex(/^\d(\.\d{1,2})?$/, 'GPA must be a number like 3.85')
    .optional(),
  activities: z.string().max(1000).optional(),
});

export const addExperienceSchema = z.object({
  company: z.string().min(1, 'Company is required.').max(200),
  role: z.string().min(1, 'Role is required.').max(200),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD.'),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD.')
    .optional(),
  current: z.boolean().optional(),
  description: z.string().max(2000).optional(),
});

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function getMyProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await studentService.getOwnProfile(req.user!.userId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateMyProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof updateProfileSchema>;
    const profile = await studentService.updateOwnProfile(req.user!.userId, input);
    res.json({ success: true, data: { profile } });
  } catch (err) {
    next(err);
  }
}

export async function getStudentById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await studentService.getPublicProfile(req.params['id'] as string);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function addEducation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.body as z.infer<typeof addEducationSchema>;
    const education = await studentService.addEducation(req.user!.userId, input);
    res.status(201).json({ success: true, data: { education } });
  } catch (err) {
    next(err);
  }
}

export async function deleteEducation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await studentService.deleteEducation(req.user!.userId, req.params['id'] as string);
    res.json({ success: true, data: { message: 'Education entry removed.' } });
  } catch (err) {
    next(err);
  }
}

export async function addExperience(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as z.infer<typeof addExperienceSchema>;
    const experience = await studentService.addExperience(req.user!.userId, input);
    res.status(201).json({ success: true, data: { experience } });
  } catch (err) {
    next(err);
  }
}

export async function deleteExperience(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await studentService.deleteExperience(req.user!.userId, req.params['id'] as string);
    res.json({ success: true, data: { message: 'Experience entry removed.' } });
  } catch (err) {
    next(err);
  }
}
