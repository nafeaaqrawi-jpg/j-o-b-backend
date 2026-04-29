import crypto from 'crypto';
import { eq, and } from 'drizzle-orm';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import OpenAI from 'openai';
import { db } from '../lib/db';
import {
  studentProfiles,
  studentEducation,
  studentExperience,
  jobPostings,
  jobApplications,
  resumeVersions,
} from '../db/schema';
import { AppError } from '../middleware/error.middleware';
import { env } from '../config/env';
import type {
  JobPosting,
  JobApplication,
  ResumeVersion,
} from '../db/schema';

// ─── Groq client (OpenAI-compatible, free tier) ───────────────────────────────

const groq = new OpenAI({
  apiKey: env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RateJobInput {
  description: string;
}

export interface JobRatingResult {
  score: number;
  skillsMatch: number;
  experienceMatch: number;
  educationMatch: number;
  explanation: string;
}

export interface GenerateResumeInput {
  description: string;
  jobTitle: string;
  company: string;
}

export interface GenerateResumeResult {
  pdfUrl: string;
  resumeId: string;
}

export interface CreateApplicationInput {
  title: string;
  company: string;
  url?: string;
  description: string;
  atsType: 'workday' | 'greenhouse' | 'lever' | 'other';
}

export interface UpdateApplicationInput {
  status?: 'saved' | 'applying' | 'submitted' | 'interviewing' | 'offered' | 'rejected';
  notes?: string;
  matchScore?: number;
}

export interface ApplicationWithPosting {
  application: JobApplication;
  jobPosting: JobPosting;
}

export interface ResumeData {
  name: string;
  email: string;
  phone: string;
  linkedin: string;
  summary: string;
  experience: Array<{
    company: string;
    role: string;
    dates: string;
    bullets: string[];
  }>;
  education: Array<{
    school: string;
    degree: string;
    dates: string;
    gpa: string;
  }>;
  skills: string[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function requireStudentProfile(userId: string) {
  const [profile] = await db
    .select()
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    throw new AppError('Student profile not found.', 404, 'PROFILE_NOT_FOUND');
  }

  return profile;
}

async function buildStudentText(userId: string): Promise<string> {
  const profile = await requireStudentProfile(userId);
  const studentId = profile.id;

  const [educationRows, experienceRows] = await Promise.all([
    db.select().from(studentEducation).where(eq(studentEducation.studentId, studentId)),
    db.select().from(studentExperience).where(eq(studentExperience.studentId, studentId)),
  ]);

  const parts: string[] = [];

  parts.push(
    `Student: ${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim(),
  );

  if (profile.school) parts.push(`School: ${profile.school}`);
  if (profile.degree && profile.major) {
    parts.push(`Degree: ${profile.degree} in ${profile.major}`);
  }
  if (profile.gpa) parts.push(`GPA: ${profile.gpa}`);
  if (profile.bio) parts.push(`Bio: ${profile.bio}`);

  const skills = (profile.skills as string[]) ?? [];
  if (skills.length > 0) parts.push(`Skills: ${skills.join(', ')}`);

  const interests = (profile.careerInterests as string[]) ?? [];
  if (interests.length > 0) parts.push(`Career interests: ${interests.join(', ')}`);

  for (const edu of educationRows) {
    parts.push(
      `Education: ${edu.degree} in ${edu.major} at ${edu.school} (${edu.startYear}–${edu.endYear ?? 'present'})`,
    );
  }

  for (const exp of experienceRows) {
    parts.push(
      `Experience: ${exp.role} at ${exp.company} (${exp.startDate}–${exp.endDate ?? 'present'}): ${exp.description ?? ''}`,
    );
  }

  return parts.join('. ');
}

// ─── Rate job ─────────────────────────────────────────────────────────────────

export async function rateJob(
  userId: string,
  input: RateJobInput,
): Promise<JobRatingResult> {
  const studentText = await buildStudentText(userId);

  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You are a career advisor. Given a student profile and a job description, rate the match from 0-100 based on skills alignment, experience relevance, and career interest fit. Return valid JSON only: { "score": number, "skillsMatch": number, "experienceMatch": number, "educationMatch": number, "explanation": string }',
      },
      {
        role: 'user',
        content: `Student profile:\n${studentText}\n\nJob description:\n${input.description}`,
      },
    ],
    temperature: 0.3,
    max_tokens: 500,
  });

  const raw = completion.choices[0]?.message?.content ?? '{}';

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AppError(
      'Failed to parse AI response. Please try again.',
      500,
      'AI_PARSE_ERROR',
    );
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('score' in parsed) ||
    !('skillsMatch' in parsed) ||
    !('experienceMatch' in parsed) ||
    !('educationMatch' in parsed) ||
    !('explanation' in parsed)
  ) {
    throw new AppError(
      'AI returned an unexpected response format.',
      500,
      'AI_PARSE_ERROR',
    );
  }

  const result = parsed as JobRatingResult;

  return {
    score: Math.min(100, Math.max(0, Math.round(Number(result.score)))),
    skillsMatch: Math.min(100, Math.max(0, Math.round(Number(result.skillsMatch)))),
    experienceMatch: Math.min(100, Math.max(0, Math.round(Number(result.experienceMatch)))),
    educationMatch: Math.min(100, Math.max(0, Math.round(Number(result.educationMatch)))),
    explanation: String(result.explanation),
  };
}

// ─── Generate resume ──────────────────────────────────────────────────────────

export async function generateResume(
  userId: string,
  input: GenerateResumeInput,
): Promise<GenerateResumeResult> {
  const studentText = await buildStudentText(userId);

  // Call OpenAI to generate structured resume JSON
  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You are an expert resume writer specializing in ATS optimization. Generate a tailored, ATS-optimized resume in valid JSON format. Return only JSON.',
      },
      {
        role: 'user',
        content: `Generate an ATS-optimized resume in JSON format for this student applying to ${input.jobTitle} at ${input.company}. Tailor the summary, experience bullet points, and skills to match this job description. Use only information from the student profile — do not invent credentials. Return JSON matching exactly this schema: { "name": string, "email": string, "phone": string, "linkedin": string, "summary": string, "experience": [{"company": string, "role": string, "dates": string, "bullets": string[]}], "education": [{"school": string, "degree": string, "dates": string, "gpa": string}], "skills": string[] }\n\nStudent profile:\n${studentText}\n\nJob description:\n${input.description}`,
      },
    ],
    temperature: 0.4,
    max_tokens: 2000,
  });

  const raw = completion.choices[0]?.message?.content ?? '{}';

  let resumeData: ResumeData;
  try {
    resumeData = JSON.parse(raw) as ResumeData;
  } catch {
    throw new AppError(
      'Failed to parse AI resume response. Please try again.',
      500,
      'AI_PARSE_ERROR',
    );
  }

  // Generate PDF
  const pdfBytes = await generateResumePdf(resumeData);

  // Upload to Cloudinary
  const publicId = `resumes/${userId}/${crypto.randomUUID()}`;
  const pdfUrl = await uploadPdfToCloudinary(pdfBytes, publicId);

  // Save resume version record
  const [resumeVersion] = await db
    .insert(resumeVersions)
    .values({
      id: crypto.randomUUID(),
      userId,
      pdfUrl,
      isBase: false,
    })
    .returning();

  if (!resumeVersion) {
    throw new AppError('Failed to save resume version.', 500, 'INSERT_FAILED');
  }

  return { pdfUrl, resumeId: resumeVersion.id };
}

// ─── PDF generation ───────────────────────────────────────────────────────────

async function generateResumePdf(data: ResumeData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]); // US Letter

  const regularFont = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  const margin = 50;
  const pageWidth = 612;
  const contentWidth = pageWidth - margin * 2;
  let y = 750;

  function drawText(
    text: string,
    x: number,
    yPos: number,
    size: number,
    isBold = false,
    color = rgb(0, 0, 0),
  ): void {
    page.drawText(text, {
      x,
      y: yPos,
      size,
      font: isBold ? boldFont : regularFont,
      color,
    });
  }

  function drawHRule(yPos: number): void {
    page.drawLine({
      start: { x: margin, y: yPos },
      end: { x: margin + contentWidth, y: yPos },
      thickness: 0.5,
      color: rgb(0.6, 0.6, 0.6),
    });
  }

  function wrapText(text: string, maxChars: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
      if ((current + ' ' + word).trim().length > maxChars) {
        if (current) lines.push(current.trim());
        current = word;
      } else {
        current = (current + ' ' + word).trim();
      }
    }
    if (current) lines.push(current.trim());
    return lines;
  }

  // ── Name ─────────────────────────────────────────────────────────────────
  drawText(data.name, margin, y, 20, true);
  y -= 22;

  // ── Contact line ──────────────────────────────────────────────────────────
  const contactParts = [data.email, data.phone, data.linkedin]
    .filter(Boolean)
    .join('  |  ');
  drawText(contactParts, margin, y, 9, false, rgb(0.3, 0.3, 0.3));
  y -= 16;

  drawHRule(y);
  y -= 14;

  // ── Summary ───────────────────────────────────────────────────────────────
  if (data.summary) {
    drawText('PROFESSIONAL SUMMARY', margin, y, 10, true);
    y -= 12;
    const summaryLines = wrapText(data.summary, 95);
    for (const line of summaryLines) {
      if (y < 60) break;
      drawText(line, margin, y, 9);
      y -= 12;
    }
    y -= 6;
    drawHRule(y);
    y -= 14;
  }

  // ── Experience ────────────────────────────────────────────────────────────
  if (data.experience && data.experience.length > 0) {
    drawText('EXPERIENCE', margin, y, 10, true);
    y -= 14;

    for (const exp of data.experience) {
      if (y < 80) break;
      drawText(exp.role, margin, y, 10, true);
      drawText(exp.dates, margin + contentWidth - 80, y, 9, false, rgb(0.4, 0.4, 0.4));
      y -= 13;
      drawText(exp.company, margin, y, 9, false, rgb(0.3, 0.3, 0.3));
      y -= 13;

      for (const bullet of exp.bullets) {
        if (y < 60) break;
        const lines = wrapText(bullet, 90);
        for (let i = 0; i < lines.length; i++) {
          if (y < 60) break;
          const prefix = i === 0 ? '•  ' : '    ';
          drawText(prefix + lines[i], margin + 8, y, 9);
          y -= 12;
        }
      }
      y -= 6;
    }

    drawHRule(y);
    y -= 14;
  }

  // ── Education ─────────────────────────────────────────────────────────────
  if (data.education && data.education.length > 0) {
    drawText('EDUCATION', margin, y, 10, true);
    y -= 14;

    for (const edu of data.education) {
      if (y < 60) break;
      drawText(edu.school, margin, y, 10, true);
      drawText(edu.dates, margin + contentWidth - 80, y, 9, false, rgb(0.4, 0.4, 0.4));
      y -= 13;
      const degreeGpa = edu.gpa ? `${edu.degree}   GPA: ${edu.gpa}` : edu.degree;
      drawText(degreeGpa, margin, y, 9, false, rgb(0.3, 0.3, 0.3));
      y -= 16;
    }

    drawHRule(y);
    y -= 14;
  }

  // ── Skills ────────────────────────────────────────────────────────────────
  if (data.skills && data.skills.length > 0) {
    drawText('SKILLS', margin, y, 10, true);
    y -= 12;
    const skillsText = data.skills.join('  ·  ');
    const skillLines = wrapText(skillsText, 95);
    for (const line of skillLines) {
      if (y < 60) break;
      drawText(line, margin, y, 9);
      y -= 12;
    }
  }

  return doc.save();
}

// ─── Cloudinary upload ────────────────────────────────────────────────────────

async function generateCloudinarySignature(
  params: Record<string, string | number>,
): Promise<string> {
  const { createHmac } = await import('crypto');
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHmac('sha256', env.CLOUDINARY_API_SECRET).update(sorted).digest('hex');
}

async function uploadPdfToCloudinary(
  pdfBytes: Uint8Array,
  publicId: string,
): Promise<string> {
  const timestamp = Math.round(Date.now() / 1000);
  const signature = await generateCloudinarySignature({ public_id: publicId, timestamp });

  const formData = new FormData();
  formData.append(
    'file',
    new Blob([pdfBytes], { type: 'application/pdf' }),
    `${publicId.split('/').pop()}.pdf`,
  );
  formData.append('public_id', publicId);
  formData.append('resource_type', 'raw');
  formData.append('api_key', env.CLOUDINARY_API_KEY);
  formData.append('timestamp', timestamp.toString());
  formData.append('signature', signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/raw/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  if (!res.ok) {
    const text = await res.text();
    console.error('[Cloudinary upload error]', text);
    throw new AppError('Failed to upload resume PDF.', 502, 'CLOUDINARY_ERROR');
  }

  const data = (await res.json()) as { secure_url: string };
  return data.secure_url;
}

// ─── Job applications ─────────────────────────────────────────────────────────

export async function listApplications(
  userId: string,
): Promise<ApplicationWithPosting[]> {
  const rows = await db
    .select({
      application: jobApplications,
      jobPosting: jobPostings,
    })
    .from(jobApplications)
    .innerJoin(jobPostings, eq(jobApplications.jobPostingId, jobPostings.id))
    .where(eq(jobApplications.userId, userId))
    .orderBy(jobApplications.updatedAt);

  return rows.map((r) => ({ application: r.application, jobPosting: r.jobPosting }));
}

export async function createApplication(
  userId: string,
  input: CreateApplicationInput,
): Promise<ApplicationWithPosting> {
  const postingId = crypto.randomUUID();
  const applicationId = crypto.randomUUID();

  const [posting] = await db
    .insert(jobPostings)
    .values({
      id: postingId,
      userId,
      title: input.title,
      company: input.company,
      url: input.url ?? null,
      description: input.description,
      atsType: input.atsType,
    })
    .returning();

  if (!posting) {
    throw new AppError('Failed to create job posting.', 500, 'INSERT_FAILED');
  }

  const [application] = await db
    .insert(jobApplications)
    .values({
      id: applicationId,
      userId,
      jobPostingId: postingId,
      status: 'saved',
    })
    .returning();

  if (!application) {
    throw new AppError('Failed to create application.', 500, 'INSERT_FAILED');
  }

  return { application, jobPosting: posting };
}

export async function updateApplication(
  applicationId: string,
  userId: string,
  input: UpdateApplicationInput,
): Promise<JobApplication> {
  const [existing] = await db
    .select({ id: jobApplications.id })
    .from(jobApplications)
    .where(
      and(
        eq(jobApplications.id, applicationId),
        eq(jobApplications.userId, userId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new AppError('Application not found.', 404, 'NOT_FOUND');
  }

  const updatePayload: Partial<typeof jobApplications.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (input.status !== undefined) updatePayload.status = input.status;
  if (input.notes !== undefined) updatePayload.notes = input.notes;
  if (input.matchScore !== undefined) updatePayload.matchScore = input.matchScore;

  const [updated] = await db
    .update(jobApplications)
    .set(updatePayload)
    .where(eq(jobApplications.id, applicationId))
    .returning();

  if (!updated) {
    throw new AppError('Failed to update application.', 500, 'UPDATE_FAILED');
  }

  return updated;
}

export async function deleteApplication(
  applicationId: string,
  userId: string,
): Promise<void> {
  const [existing] = await db
    .select({ id: jobApplications.id, jobPostingId: jobApplications.jobPostingId })
    .from(jobApplications)
    .where(
      and(
        eq(jobApplications.id, applicationId),
        eq(jobApplications.userId, userId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new AppError('Application not found.', 404, 'NOT_FOUND');
  }

  // Also clean up associated resume versions for this job before deleting
  await db
    .update(resumeVersions)
    .set({ jobId: null })
    .where(eq(resumeVersions.jobId, existing.jobPostingId));

  await db.delete(jobApplications).where(eq(jobApplications.id, applicationId));
  await db.delete(jobPostings).where(eq(jobPostings.id, existing.jobPostingId));
}
