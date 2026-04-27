/**
 * Michigan Ross Alumni Seed Data
 * 25 professionals across Goldman Sachs, Morgan Stanley, McKinsey, Google, Meta, JPMorgan.
 * Run with: npm run seed
 */

import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

import { db } from '../../lib/db';
import { companies, professionals } from '../schema';
import type { NewCompany, NewProfessional } from '../schema';

// ─── Companies ────────────────────────────────────────────────────────────────

export const seedCompanies: NewCompany[] = [
  {
    id: crypto.randomUUID(),
    name: 'Goldman Sachs',
    industry: 'finance',
    tier: 'bulge_bracket',
    website: 'https://www.goldmansachs.com',
    isPartner: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'Morgan Stanley',
    industry: 'finance',
    tier: 'bulge_bracket',
    website: 'https://www.morganstanley.com',
    isPartner: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'JPMorgan Chase',
    industry: 'finance',
    tier: 'bulge_bracket',
    website: 'https://www.jpmorganchase.com',
    isPartner: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'McKinsey & Company',
    industry: 'consulting',
    tier: 'other',
    website: 'https://www.mckinsey.com',
    isPartner: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'Google',
    industry: 'tech',
    tier: 'faang',
    website: 'https://www.google.com',
    isPartner: false,
  },
  {
    id: crypto.randomUUID(),
    name: 'Meta',
    industry: 'tech',
    tier: 'faang',
    website: 'https://www.meta.com',
    isPartner: false,
  },
];

// Build a name-to-id map so we can reference companies by name below
function buildCompanyMap(companies: NewCompany[]): Record<string, string> {
  return Object.fromEntries(companies.map((c) => [c.name, c.id as string]));
}

// ─── Professionals ────────────────────────────────────────────────────────────

function makeProfessionals(companyMap: Record<string, string>): NewProfessional[] {
  return [
    // ── Goldman Sachs (5) ───────────────────────────────────────────────────
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Goldman Sachs']!,
      firstName: 'James',
      lastName: 'Whitfield',
      role: 'Vice President, Investment Banking',
      experienceYears: 9,
      verifiedEmail: 'j.whitfield@gs.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2015,
      bio:
        'Led M&A advisory for mid-market tech companies. Michigan Ross BBA \'15, CFA charterholder. Happy to chat about IB recruiting, deal flow, and the analyst experience.',
      linkedinUrl: 'https://www.linkedin.com/in/jwhitfield-gs',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Goldman Sachs']!,
      firstName: 'Priya',
      lastName: 'Mehta',
      role: 'Associate, Equity Research',
      experienceYears: 5,
      verifiedEmail: 'p.mehta@gs.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2019,
      bio:
        'Coverage analyst for the TMT sector at GS Equity Research. Formerly an intern at Ross — still deeply invested in the Michigan community.',
      linkedinUrl: 'https://www.linkedin.com/in/priyamehta-equity',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Goldman Sachs']!,
      firstName: 'Marcus',
      lastName: 'Thornton',
      role: 'Analyst, Securities Division',
      experienceYears: 3,
      verifiedEmail: 'm.thornton@gs.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2021,
      bio:
        'Fixed income trading desk analyst. Graduated Ross with honors. Passionate about quantitative strategies and mentoring incoming analysts from Michigan.',
      linkedinUrl: 'https://www.linkedin.com/in/marcusthornton-gs',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Goldman Sachs']!,
      firstName: 'Sophia',
      lastName: 'Keller',
      role: 'Executive Director, Private Wealth Management',
      experienceYears: 14,
      verifiedEmail: 's.keller@gs.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2010,
      bio:
        'Managing client portfolios of $500M+. Avid advocate for women in finance. Happy to connect with Ross students exploring PWM or wealth advisory tracks.',
      linkedinUrl: 'https://www.linkedin.com/in/sophiakeller-pwm',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Goldman Sachs']!,
      firstName: 'Daniel',
      lastName: 'Park',
      role: 'Managing Director, Technology Investment Banking',
      experienceYears: 18,
      verifiedEmail: 'd.park@gs.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2006,
      bio:
        'Led $20B+ in technology transactions including landmark SaaS IPOs. EMBA from Ross. Mentor at Michigan Business Challenge.',
      linkedinUrl: 'https://www.linkedin.com/in/danielpark-techib',
      isVerified: true,
    },

    // ── Morgan Stanley (4) ──────────────────────────────────────────────────
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Morgan Stanley']!,
      firstName: 'Rachel',
      lastName: 'Nguyen',
      role: 'Analyst, Global Capital Markets',
      experienceYears: 2,
      verifiedEmail: 'r.nguyen@ms.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2022,
      bio:
        'Recent Ross grad navigating my first years in capital markets. Focused on equity offerings and convertible debt. Love connecting with fellow Ross students.',
      linkedinUrl: 'https://www.linkedin.com/in/rachelnguyen-ms',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Morgan Stanley']!,
      firstName: 'Tyler',
      lastName: 'Okafor',
      role: 'Associate, Mergers & Acquisitions',
      experienceYears: 6,
      verifiedEmail: 't.okafor@ms.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2018,
      bio:
        'M&A advisory with focus on healthcare and consumer sectors. Former Goldman analyst. Ross BBA \'18. Currently mentoring through Michigan\'s Wolverine Career Network.',
      linkedinUrl: 'https://www.linkedin.com/in/tylerokafor-ma',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Morgan Stanley']!,
      firstName: 'Lauren',
      lastName: 'Briggs',
      role: 'Vice President, Investment Management',
      experienceYears: 11,
      verifiedEmail: 'l.briggs@ms.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2013,
      bio:
        'Portfolio construction and risk management for institutional clients. CFA Level III. Recruits from Ross every fall for our IM analyst program.',
      linkedinUrl: 'https://www.linkedin.com/in/laurenbriggs-im',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Morgan Stanley']!,
      firstName: 'Kevin',
      lastName: 'Zhao',
      role: 'Director, Technology Equity Research',
      experienceYears: 15,
      verifiedEmail: 'k.zhao@ms.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2009,
      bio:
        'Top-rated analyst covering semiconductor and cloud infrastructure companies. Guest speaker at Ross Finance Club. Happy to give feedback on equity research writing.',
      linkedinUrl: 'https://www.linkedin.com/in/kevinzhao-research',
      isVerified: true,
    },

    // ── JPMorgan Chase (4) ──────────────────────────────────────────────────
    {
      id: crypto.randomUUID(),
      companyId: companyMap['JPMorgan Chase']!,
      firstName: 'Aisha',
      lastName: 'Williams',
      role: 'Analyst, Corporate Banking',
      experienceYears: 2,
      verifiedEmail: 'a.williams@jpmorgan.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2023,
      bio:
        'First-year analyst covering industrials. Ross BBA \'23. Campus recruiter for JPM\'s corporate banking rotational program at Michigan.',
      linkedinUrl: 'https://www.linkedin.com/in/aishawilliams-jpm',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['JPMorgan Chase']!,
      firstName: 'Chris',
      lastName: 'Andersen',
      role: 'Associate, Leveraged Finance',
      experienceYears: 5,
      verifiedEmail: 'c.andersen@jpmorgan.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2019,
      bio:
        'Structuring high-yield and leveraged loan transactions for PE-backed issuers. Ross grad, former Big 10 swimmer. Enthusiastic about sponsor coverage and LBO modeling.',
      linkedinUrl: 'https://www.linkedin.com/in/chrisandersen-lf',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['JPMorgan Chase']!,
      firstName: 'Emily',
      lastName: 'Santos',
      role: 'Vice President, Commercial Real Estate',
      experienceYears: 10,
      verifiedEmail: 'e.santos@jpmorgan.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2014,
      bio:
        'Originating and structuring CRE loans across office, multifamily, and industrial sectors. Ross Real Estate Club advisor.',
      linkedinUrl: 'https://www.linkedin.com/in/emilysantos-cre',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['JPMorgan Chase']!,
      firstName: 'Nathan',
      lastName: 'Coleman',
      role: 'Executive Director, Quantitative Research',
      experienceYears: 16,
      verifiedEmail: 'n.coleman@jpmorgan.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2008,
      bio:
        'Building systematic trading strategies and risk models. PhD in Financial Mathematics from U of M. Bridge between quant and fundamental disciplines.',
      linkedinUrl: 'https://www.linkedin.com/in/nathancoleman-quant',
      isVerified: true,
    },

    // ── McKinsey & Company (4) ───────────────────────────────────────────────
    {
      id: crypto.randomUUID(),
      companyId: companyMap['McKinsey & Company']!,
      firstName: 'Isabella',
      lastName: 'Torres',
      role: 'Senior Associate, Strategy & Corporate Finance',
      experienceYears: 5,
      verifiedEmail: 'i.torres@mckinsey.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2019,
      bio:
        'Case interview coach and Ross alum. Focused on financial services transformation and digital strategy. Ask me anything about the McKinsey recruiting process.',
      linkedinUrl: 'https://www.linkedin.com/in/isabellatorres-mckinsey',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['McKinsey & Company']!,
      firstName: 'Brian',
      lastName: 'Foster',
      role: 'Engagement Manager, Operations Practice',
      experienceYears: 8,
      verifiedEmail: 'b.foster@mckinsey.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2016,
      bio:
        'Leading client teams on operational transformation for Fortune 500 manufacturers. Ross MBA, former PE analyst. Active in McKinsey\'s Michigan campus recruiting.',
      linkedinUrl: 'https://www.linkedin.com/in/brianfoster-ops',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['McKinsey & Company']!,
      firstName: 'Nadia',
      lastName: 'Hoffman',
      role: 'Partner, Healthcare Practice',
      experienceYears: 17,
      verifiedEmail: 'n.hoffman@mckinsey.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2007,
      bio:
        'Advising health systems, payers, and pharma companies on strategy and growth. Ross BBA, Harvard MBA. Mentor for students pursuing healthcare consulting.',
      linkedinUrl: 'https://www.linkedin.com/in/nadiahoffman-health',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['McKinsey & Company']!,
      firstName: 'Derrick',
      lastName: 'Washington',
      role: 'Associate, Technology & Digital Practice',
      experienceYears: 3,
      verifiedEmail: 'd.washington@mckinsey.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2021,
      bio:
        'Gen AI strategy and digital transformation projects. Ross BBA \'21, CS minor. Strong believer in the value of a business-technology hybrid background.',
      linkedinUrl: 'https://www.linkedin.com/in/derrickwashington-tech',
      isVerified: true,
    },

    // ── Google (4) ───────────────────────────────────────────────────────────
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Google']!,
      firstName: 'Amanda',
      lastName: 'Li',
      role: 'Product Manager, Google Ads',
      experienceYears: 7,
      verifiedEmail: 'amanda.li@google.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2017,
      bio:
        'PM for Google\'s performance advertising platform. Ross BBA, CS background. Previously at Amazon. Happy to discuss APM programs and tech PM interviews.',
      linkedinUrl: 'https://www.linkedin.com/in/amandali-goog',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Google']!,
      firstName: 'Sam',
      lastName: 'Patel',
      role: 'Senior Software Engineer, Infrastructure',
      experienceYears: 8,
      verifiedEmail: 's.patel@google.com',
      alumniSchool: 'University of Michigan — College of Engineering',
      alumniYear: 2016,
      bio:
        'Working on distributed systems at planetary scale. Michigan CS \'16. Frequently interviews candidates from U of M. Mentor at M-STEM Academies.',
      linkedinUrl: 'https://www.linkedin.com/in/sampatel-swe',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Google']!,
      firstName: 'Tara',
      lastName: 'Jensen',
      role: 'Finance Manager, YouTube Partnerships',
      experienceYears: 6,
      verifiedEmail: 't.jensen@google.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2018,
      bio:
        'Financial planning for global creator partnerships. Joined Google through the Finance Associate Program. Loves talking about FAANG finance rotational programs.',
      linkedinUrl: 'https://www.linkedin.com/in/tarajensen-yt',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Google']!,
      firstName: 'Michael',
      lastName: 'Grant',
      role: 'Head of Strategy & Operations, Google Cloud',
      experienceYears: 12,
      verifiedEmail: 'm.grant@google.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2012,
      bio:
        'Running Cloud go-to-market strategy and operations for EMEA. Former McKinsey. Ross MBA. Ask me about MBA-to-strategy careers in Big Tech.',
      linkedinUrl: 'https://www.linkedin.com/in/michaelgrant-cloud',
      isVerified: true,
    },

    // ── Meta (4) ─────────────────────────────────────────────────────────────
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Meta']!,
      firstName: 'Jordan',
      lastName: 'Brooks',
      role: 'Product Manager, Reality Labs',
      experienceYears: 5,
      verifiedEmail: 'j.brooks@meta.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2019,
      bio:
        'Building AR/VR products at the intersection of hardware and software. Ross BBA \'19. Passionate about emerging technology and spatial computing.',
      linkedinUrl: 'https://www.linkedin.com/in/jordanbrooks-meta',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Meta']!,
      firstName: 'Claire',
      lastName: 'Wu',
      role: 'Data Scientist, Growth',
      experienceYears: 4,
      verifiedEmail: 'c.wu@meta.com',
      alumniSchool: 'University of Michigan — School of Information',
      alumniYear: 2020,
      bio:
        'Using experimentation and causal inference to drive user acquisition. Michigan SI \'20. Volunteering as a data science interview coach for Ross Analytics Club.',
      linkedinUrl: 'https://www.linkedin.com/in/clairewu-ds',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Meta']!,
      firstName: 'Ryan',
      lastName: 'Kim',
      role: 'Finance Director, Instagram',
      experienceYears: 13,
      verifiedEmail: 'r.kim@meta.com',
      alumniSchool: 'University of Michigan — Ross School of Business',
      alumniYear: 2011,
      bio:
        'Running financial strategy and FP&A for Instagram globally. CPA, former investment banker. Active in the Ross Finance alumni network.',
      linkedinUrl: 'https://www.linkedin.com/in/ryankim-meta',
      isVerified: true,
    },
    {
      id: crypto.randomUUID(),
      companyId: companyMap['Meta']!,
      firstName: 'Olivia',
      lastName: 'Reyes',
      role: 'Senior Product Designer, Threads',
      experienceYears: 6,
      verifiedEmail: 'o.reyes@meta.com',
      alumniSchool: 'University of Michigan — Stamps School of Art & Design',
      alumniYear: 2018,
      bio:
        'Designing the future of public conversation at Meta. U of M Stamps \'18. Recruiter for Meta\'s Rotational Product Design program.',
      linkedinUrl: 'https://www.linkedin.com/in/oliviareyes-design',
      isVerified: true,
    },
  ];
}

export const rossAlumni = makeProfessionals(buildCompanyMap(seedCompanies));

// ─── Seed runner ──────────────────────────────────────────────────────────────

export async function runSeed(): Promise<void> {
  console.log('[seed] Inserting companies...');

  // Insert companies — skip duplicates by name (unique constraint)
  for (const company of seedCompanies) {
    try {
      await db.insert(companies).values(company).onConflictDoNothing();
    } catch (err) {
      console.warn(`[seed] Skipped company "${company.name}":`, err);
    }
  }

  // Fetch freshly-inserted company IDs by name so our professionals reference the real DB ids
  const { eq } = await import('drizzle-orm');
  const dbCompanies = await db.select({ id: companies.id, name: companies.name }).from(companies);
  const liveCompanyMap = Object.fromEntries(dbCompanies.map((c) => [c.name, c.id]));

  // Rebuild professionals list using live IDs
  const liveProfessionals = makeProfessionals(liveCompanyMap as Record<string, string>);

  console.log('[seed] Inserting professionals...');
  for (const pro of liveProfessionals) {
    try {
      await db.insert(professionals).values(pro).onConflictDoNothing();
    } catch (err) {
      console.warn(`[seed] Skipped professional "${pro.firstName} ${pro.lastName}":`, err);
    }
  }

  console.log('[seed] Done. Inserted up to 6 companies and 25 professionals.');
}

// Run when executed directly
runSeed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed] Fatal error:', err);
    process.exit(1);
  });
