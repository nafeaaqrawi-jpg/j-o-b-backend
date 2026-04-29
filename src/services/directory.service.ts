import { eq, and, or, ilike, sql } from 'drizzle-orm';
import { db } from '../lib/db';
import { professionals, companies } from '../db/schema';
import { AppError } from '../middleware/error.middleware';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ProfessionalListItem {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  companyName: string;
  companyId: string;
  industry: 'finance' | 'tech' | 'consulting' | 'other';
  tier: 'bulge_bracket' | 'boutique' | 'faang' | 'startup' | 'other';
  experienceYears: number;
  verifiedEmail: string | null;
  alumniSchool: string | null;
  alumniYear: number | null;
  headshotUrl: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  isVerified: boolean;
}

export interface ProfessionalDetail extends ProfessionalListItem {
  companyWebsite: string | null;
  companyLogoUrl: string | null;
  isPartner: boolean;
  createdAt: Date;
}

export interface ProfessionalListResult {
  professionals: ProfessionalListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface ProfessionalFilters {
  search?: string;
  industry?: 'finance' | 'tech' | 'consulting' | 'other';
  firm?: string;
  alumni?: string;
  page?: number;
  limit?: number;
}

export interface CompanyWithCount {
  id: string;
  name: string;
  industry: 'finance' | 'tech' | 'consulting' | 'other';
  tier: 'bulge_bracket' | 'boutique' | 'faang' | 'startup' | 'other';
  website: string | null;
  logoUrl: string | null;
  isPartner: boolean;
  professionalCount: number;
}

// ─── List professionals ───────────────────────────────────────────────────────

export async function listProfessionals(
  filters: ProfessionalFilters,
): Promise<ProfessionalListResult> {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  const offset = (page - 1) * limit;

  // Build WHERE conditions
  const conditions = [];

  if (filters.industry) {
    conditions.push(eq(companies.industry, filters.industry));
  }

  if (filters.firm) {
    conditions.push(ilike(companies.name, `%${filters.firm}%`));
  }

  if (filters.alumni) {
    conditions.push(ilike(professionals.alumniSchool, `%${filters.alumni}%`));
  }

  if (filters.search) {
    const term = `%${filters.search}%`;
    conditions.push(
      or(
        ilike(professionals.firstName, term),
        ilike(professionals.lastName, term),
        ilike(professionals.role, term),
        ilike(companies.name, term),
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Execute data + count queries in parallel
  const [rows, countRows] = await Promise.all([
    db
      .select({
        id: professionals.id,
        firstName: professionals.firstName,
        lastName: professionals.lastName,
        role: professionals.role,
        companyName: companies.name,
        companyId: companies.id,
        industry: companies.industry,
        tier: companies.tier,
        experienceYears: professionals.experienceYears,
        verifiedEmail: professionals.verifiedEmail,
        alumniSchool: professionals.alumniSchool,
        alumniYear: professionals.alumniYear,
        headshotUrl: professionals.headshotUrl,
        bio: professionals.bio,
        linkedinUrl: professionals.linkedinUrl,
        isVerified: professionals.isVerified,
      })
      .from(professionals)
      .innerJoin(companies, eq(professionals.companyId, companies.id))
      .where(whereClause)
      .orderBy(professionals.firstName)
      .limit(limit)
      .offset(offset),

    db
      .select({ count: sql<number>`count(*)::int` })
      .from(professionals)
      .innerJoin(companies, eq(professionals.companyId, companies.id))
      .where(whereClause),
  ]);

  const total = countRows[0]?.count ?? 0;

  return { professionals: rows, total, page, limit };
}

// ─── Get single professional ──────────────────────────────────────────────────

export async function getProfessionalById(id: string): Promise<ProfessionalDetail> {
  const [row] = await db
    .select({
      id: professionals.id,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      role: professionals.role,
      companyName: companies.name,
      companyId: companies.id,
      industry: companies.industry,
      tier: companies.tier,
      experienceYears: professionals.experienceYears,
      verifiedEmail: professionals.verifiedEmail,
      alumniSchool: professionals.alumniSchool,
      alumniYear: professionals.alumniYear,
      headshotUrl: professionals.headshotUrl,
      bio: professionals.bio,
      linkedinUrl: professionals.linkedinUrl,
      isVerified: professionals.isVerified,
      companyWebsite: companies.website,
      companyLogoUrl: companies.logoUrl,
      isPartner: companies.isPartner,
      createdAt: professionals.createdAt,
    })
    .from(professionals)
    .innerJoin(companies, eq(professionals.companyId, companies.id))
    .where(eq(professionals.id, id))
    .limit(1);

  if (!row) {
    throw new AppError('Professional not found.', 404, 'NOT_FOUND');
  }

  return row;
}

// ─── List companies with professional counts ──────────────────────────────────

export async function listCompanies(): Promise<CompanyWithCount[]> {
  const rows = await db
    .select({
      id: companies.id,
      name: companies.name,
      industry: companies.industry,
      tier: companies.tier,
      website: companies.website,
      logoUrl: companies.logoUrl,
      isPartner: companies.isPartner,
      professionalCount: sql<number>`count(${professionals.id})::int`,
    })
    .from(companies)
    .leftJoin(professionals, eq(professionals.companyId, companies.id))
    .groupBy(companies.id)
    .orderBy(companies.name);

  return rows;
}
