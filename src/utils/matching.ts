import type { MatchExplanationData, ParsedResumeData } from '../db/schema.ts';

export interface MatchableJob {
  id: number;
  title: string;
  company: string;
  location: string;
  workType: string;
  experienceLevel: string;
  minYears: number;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
}

export interface JobMatchResult {
  jobId: number;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  preferredMatched: string[];
  explanation: MatchExplanationData;
}

export interface AtsCheckResult {
  score: number;
  readabilityScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  checks: Array<{
    label: string;
    status: 'pass' | 'warn' | 'fail';
    detail: string;
  }>;
  disclaimer: string;
}

const STOP_WORDS = new Set([
  'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about', 'into', 'team',
  'work', 'role', 'years', 'experience', 'strong', 'skills', 'ability', 'building',
  'across', 'using', 'including', 'design', 'build', 'develop', 'maintain', 'working',
  'knowledge', 'familiarity', 'preferred', 'required', 'company', 'remote', 'hybrid',
  'onsite', 'full', 'time', 'part', 'plus', 'good', 'great', 'high', 'their', 'they',
  'them', 'such', 'more', 'most', 'some', 'other', 'both', 'each', 'also', 'well',
  'and', 'for', 'the', 'are', 'you', 'our', 'who', 'can', 'all', 'not', 'but',
  'any', 'get', 'use', 'new', 'looking', 'seeking', 'ideal', 'candidate', 'join',
  'help', 'make', 'take', 'own', 'hands', 'plus', 'bonus', 'nice', 'must', 'like',
  'through', 'while', 'where', 'what', 'when', 'how', 'very', 'over', 'under',
  'closely', 'strong', 'deep', 'solid', 'proven', 'real', 'end', 'scale', 'operate',
  'essential', 'value', 'tools', 'systems', 'services', 'software', 'platform',
]);

export function normalizeSkill(skill: string): string {
  return skill
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\.js$/i, '')
    .replace(/^node$/i, 'nodejs')
    .replace(/^react$/i, 'react')
    .replace(/^postgres$/i, 'postgresql')
    .replace(/^ts$/i, 'typescript')
    .replace(/^js$/i, 'javascript');
}

export function buildCandidateSkillSet(
  resume: ParsedResumeData,
  extraSkills: string[] = [],
): Set<string> {
  const combined = new Set<string>();
  const add = (s: string) => {
    const clean = normalizeSkill(s);
    if (clean.length >= 2) combined.add(clean);
  };

  for (const s of resume.skills || []) add(s);
  for (const s of extraSkills) add(s);

  const prose = [
    resume.headline,
    resume.summary,
    ...resume.experience.flatMap((e) => [e.role, ...e.bullets]),
    ...resume.projects.flatMap((p) => [p.name, p.stack, p.description]),
  ]
    .join(' ')
    .toLowerCase();

  const knownTokens = [
    'typescript', 'javascript', 'python', 'java', 'go', 'rust', 'sql', 'postgresql',
    'mysql', 'mongodb', 'redis', 'react', 'next.js', 'nextjs', 'vue', 'angular',
    'node.js', 'nodejs', 'express', 'fastapi', 'django', 'flask', 'graphql', 'rest',
    'docker', 'kubernetes', 'aws', 'gcp', 'azure', 'terraform', 'ci/cd', 'git',
    'tailwind', 'html', 'css', 'playwright', 'jest', 'vitest', 'pytorch', 'tensorflow',
    'langchain', 'rag', 'embeddings', 'pgvector', 'llm', 'machine learning', 'nlp',
    'pandas', 'numpy', 'airflow', 'kafka', 'spark', 'figma', 'system design',
  ];
  for (const token of knownTokens) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(prose)) {
      add(token);
    }
  }

  return combined;
}

export function calculateJobMatch(
  resume: ParsedResumeData,
  candidateYears: number,
  preferredLocation: string,
  preferredWorkType: string,
  job: MatchableJob,
  extraSkills: string[] = [],
): JobMatchResult {
  const candidateSkills = buildCandidateSkillSet(resume, extraSkills);

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  const preferredMatched: string[] = [];

  for (const skill of job.requiredSkills) {
    const norm = normalizeSkill(skill);
    if (candidateSkills.has(norm)) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  for (const skill of job.preferredSkills) {
    if (candidateSkills.has(normalizeSkill(skill))) {
      preferredMatched.push(skill);
    }
  }

  const reqTotal = job.requiredSkills.length;
  const reqRatio = reqTotal > 0 ? matchedSkills.length / reqTotal : 0.6;
  const prefBonus =
    job.preferredSkills.length > 0
      ? (preferredMatched.length / job.preferredSkills.length) * 0.15
      : 0;
  const skillScore = Math.min(100, Math.round((reqRatio * 0.85 + prefBonus) * 100));

  let experienceScore = 100;
  if (candidateYears < job.minYears) {
    const gap = job.minYears - candidateYears;
    experienceScore = Math.max(40, Math.round(100 - gap * 18));
  } else if (candidateYears >= job.minYears + 4) {
    experienceScore = 92;
  }

  const candLoc = (preferredLocation || resume.location || '').toLowerCase();
  const jobLoc = job.location.toLowerCase();
  let locationScore = 75;
  if (job.workType.toLowerCase() === 'remote') {
    locationScore = preferredWorkType.toLowerCase() === 'onsite' ? 70 : 100;
  } else if (candLoc && (jobLoc.includes(candLoc.split(',')[0].trim()) || candLoc.includes(jobLoc.split(',')[0].trim()))) {
    locationScore = 100;
  } else if (
    preferredWorkType.toLowerCase() !== 'any' &&
    job.workType.toLowerCase() === preferredWorkType.toLowerCase()
  ) {
    locationScore = 88;
  } else {
    locationScore = 62;
  }

  const hasDegree = resume.education.some(
    (e) => e.degree.trim().length > 0 && e.institution.trim().length > 0,
  );
  const educationScore = hasDegree ? 95 : 65;

  const weighted =
    skillScore * 0.58 +
    experienceScore * 0.2 +
    locationScore * 0.14 +
    educationScore * 0.08;
  const matchScore = Math.max(15, Math.min(99, Math.round(weighted)));

  const notes: string[] = [];
  if (reqTotal > 0) {
    notes.push(`Matches ${matchedSkills.length} of ${reqTotal} core listed skills.`);
  }
  if (preferredMatched.length > 0) {
    notes.push(`Bonus alignment on ${preferredMatched.join(', ')}.`);
  }
  if (candidateYears >= job.minYears) {
    notes.push(`Experience (${candidateYears} yrs) meets the ${job.minYears}+ yr guideline.`);
  } else {
    notes.push(`Listed role asks for ${job.minYears}+ yrs; profile shows ${candidateYears} yrs.`);
  }
  if (missingSkills.length > 0) {
    notes.push(`Consider documenting verified experience with ${missingSkills.slice(0, 3).join(', ')}.`);
  }

  return {
    jobId: job.id,
    matchScore,
    matchedSkills,
    missingSkills,
    preferredMatched,
    explanation: {
      skillScore,
      experienceScore,
      locationScore,
      educationScore,
      notes,
    },
  };
}

export function extractKeywords(text: string, limit = 18): string[] {
  const counts = new Map<string, number>();
  const matches = text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) ?? [];
  for (const raw of matches) {
    const clean = raw.replace(/[.-]+$/, '');
    if (clean.length < 3 || STOP_WORDS.has(clean)) continue;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

export function runDeterministicAtsCheck(
  resume: ParsedResumeData,
  rawText: string,
  jobDescription: string,
  requiredSkills: string[] = [],
): AtsCheckResult {
  const fullText = [
    rawText,
    resume.fullName,
    resume.headline,
    resume.summary,
    resume.skills.join(' '),
    resume.experience.map((e) => `${e.role} ${e.company} ${e.bullets.join(' ')}`).join(' '),
    resume.education.map((e) => `${e.degree} ${e.institution} ${e.details}`).join(' '),
    resume.projects.map((p) => `${p.name} ${p.stack} ${p.description}`).join(' '),
  ]
    .join(' ')
    .trim();

  const lower = fullText.toLowerCase();
  const checks: AtsCheckResult['checks'] = [];

  const hasContact = Boolean(resume.email.trim() && resume.phone.trim());
  checks.push({
    label: 'Contact details',
    status: hasContact ? 'pass' : 'warn',
    detail: hasContact
      ? 'Email and phone number are both cleanly parsed.'
      : 'Add both an email address and phone number for recruiter contact.',
  });

  const hasSummary = resume.summary.trim().length >= 60;
  checks.push({
    label: 'Professional summary',
    status: hasSummary ? 'pass' : 'warn',
    detail: hasSummary
      ? `Summary length is ${resume.summary.trim().split(/\s+/).length} words — scannable and clear.`
      : 'Include a concise 2–3 sentence summary describing your domain focus.',
  });

  const hasExperience = resume.experience.length > 0 && resume.experience.some((e) => e.bullets.length > 0);
  checks.push({
    label: 'Work experience section',
    status: hasExperience ? 'pass' : 'fail',
    detail: hasExperience
      ? `${resume.experience.length} role(s) with structured achievement bullets detected.`
      : 'Add at least one experience role or internship with bullet points.',
  });

  const allBullets = resume.experience.flatMap((e) => e.bullets);
  const quantifiedCount = allBullets.filter((b) => /\d+%|\$\d+|\d+x|\d+\+|\b\d{2,}\b/.test(b)).length;
  checks.push({
    label: 'Measurable impact metrics',
    status: quantifiedCount >= 2 ? 'pass' : quantifiedCount === 1 ? 'warn' : 'fail',
    detail:
      quantifiedCount >= 2
        ? `${quantifiedCount} of ${allBullets.length} experience bullets include concrete numbers.`
        : 'Quantify outcomes where factual (percentages, latency, users, or delivery time).',
  });

  const hasEducation = resume.education.length > 0;
  checks.push({
    label: 'Education section',
    status: hasEducation ? 'pass' : 'warn',
    detail: hasEducation
      ? `${resume.education.length} education entry(ies) formatted consistently.`
      : 'Education section is empty — add degree, institution, and year.',
  });

  const hasSkills = resume.skills.length >= 6;
  checks.push({
    label: 'Skills inventory',
    status: hasSkills ? 'pass' : 'warn',
    detail: hasSkills
      ? `${resume.skills.length} skills extracted for role matching.`
      : `Only ${resume.skills.length} skill(s) listed — aim for 8–16 verified technical and domain skills.`,
  });

  const termMap = new Map<string, string>();
  for (const raw of [...requiredSkills, ...extractKeywords(jobDescription, 14)]) {
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length >= 2 && !STOP_WORDS.has(key) && !termMap.has(key)) {
      termMap.set(key, trimmed);
    }
  }
  const targetTerms = Array.from(termMap.values());

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const term of targetTerms) {
    const norm = term.toLowerCase();
    const alt = norm.replace(/\.js$/, '');
    if (lower.includes(norm) || (alt.length >= 3 && lower.includes(alt))) {
      matchedKeywords.push(term);
    } else {
      missingKeywords.push(term);
    }
  }

  const keywordRatio =
    targetTerms.length > 0 ? matchedKeywords.length / targetTerms.length : 0.7;

  checks.push({
    label: 'Target job keyword coverage',
    status: keywordRatio >= 0.7 ? 'pass' : keywordRatio >= 0.45 ? 'warn' : 'fail',
    detail:
      targetTerms.length > 0
        ? `Matched ${matchedKeywords.length} of ${targetTerms.length} extracted keywords from the target description.`
        : 'Paste or select a target job description to evaluate keyword alignment.',
  });

  const wordCount = fullText.split(/\s+/).filter(Boolean).length;
  const goodLength = wordCount >= 180 && wordCount <= 950;
  checks.push({
    label: 'Length & readability',
    status: goodLength ? 'pass' : 'warn',
    detail: `${wordCount} words parsed. Standard single-column ATS-friendly resumes stay between 250 and 900 words.`,
  });

  const passPoints = checks.reduce((acc, c) => acc + (c.status === 'pass' ? 1 : c.status === 'warn' ? 0.55 : 0.15), 0);
  const structureScore = Math.round((passPoints / checks.length) * 100);
  const readabilityScore = goodLength ? 92 : Math.max(58, 92 - Math.abs(wordCount - 450) / 18);
  const score = Math.max(
    25,
    Math.min(
      98,
      Math.round(structureScore * 0.55 + keywordRatio * 100 * 0.45),
    ),
  );

  return {
    score,
    readabilityScore: Math.round(readabilityScore),
    matchedKeywords: matchedKeywords.slice(0, 16),
    missingKeywords: missingKeywords.slice(0, 14),
    checks,
    disclaimer:
      'These checks evaluate standard formatting, section structure, readability, and keyword alignment. They do not reproduce every employer’s proprietary ATS ranking system.',
  };
}

export function resumeToPlainText(resume: ParsedResumeData): string {
  const lines: string[] = [];
  lines.push(resume.fullName);
  if (resume.headline) lines.push(resume.headline);
  lines.push(
    [resume.email, resume.phone, resume.location, resume.linkedin, resume.portfolio]
      .filter(Boolean)
      .join(' | '),
  );
  if (resume.summary) {
    lines.push('', 'SUMMARY', resume.summary);
  }
  if (resume.skills.length) {
    lines.push('', 'SKILLS', resume.skills.join(', '));
  }
  if (resume.experience.length) {
    lines.push('', 'EXPERIENCE');
    for (const exp of resume.experience) {
      lines.push(`${exp.role} — ${exp.company} (${exp.dates})${exp.location ? `, ${exp.location}` : ''}`);
      for (const b of exp.bullets) {
        lines.push(`- ${b}`);
      }
    }
  }
  if (resume.projects.length) {
    lines.push('', 'PROJECTS');
    for (const proj of resume.projects) {
      lines.push(`${proj.name} [${proj.stack}]${proj.link ? ` (${proj.link})` : ''}`);
      lines.push(proj.description);
    }
  }
  if (resume.education.length) {
    lines.push('', 'EDUCATION');
    for (const edu of resume.education) {
      lines.push(`${edu.degree} — ${edu.institution} (${edu.year})${edu.details ? ` | ${edu.details}` : ''}`);
    }
  }
  return lines.join('\n');
}
