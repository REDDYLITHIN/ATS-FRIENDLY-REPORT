import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCandidateSkillSet,
  calculateJobMatch,
  normalizeSkill,
  runDeterministicAtsCheck,
} from './matching';
import { parseResumeTextLocally } from './resumeParser';
import { isIndiaLocation, SAMPLE_CANDIDATE_RESUME } from './seedData';

test('normalizeSkill handles aliases and punctuation', () => {
  assert.equal(normalizeSkill('Node.js'), 'nodejs');
  assert.equal(normalizeSkill('  Postgres  '), 'postgresql');
  assert.equal(normalizeSkill('TS'), 'typescript');
  assert.equal(normalizeSkill('Next.js'), 'next');
});

test('buildCandidateSkillSet detects explicit and prose-embedded skills', () => {
  const set = buildCandidateSkillSet(SAMPLE_CANDIDATE_RESUME);
  assert.equal(set.has('typescript'), true);
  assert.equal(set.has('postgresql'), true);
  assert.equal(set.has('redis'), true);
  assert.equal(set.has('kubernetes'), false);
});

test('calculateJobMatch scores stronger skill overlap higher and explains gaps', () => {
  const highFit = calculateJobMatch(
    SAMPLE_CANDIDATE_RESUME,
    4,
    'Bengaluru, India',
    'Hybrid',
    {
      id: 1,
      title: 'Full Stack Engineer',
      company: 'Northstar',
      location: 'Bengaluru, India',
      workType: 'Hybrid',
      experienceLevel: 'Mid-level',
      minYears: 3,
      description: 'React, TypeScript, Node.js, PostgreSQL, Redis',
      requiredSkills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Redis'],
      preferredSkills: ['Docker'],
    },
  );
  const lowFit = calculateJobMatch(
    SAMPLE_CANDIDATE_RESUME,
    1,
    'Bengaluru, India',
    'Onsite',
    {
      id: 2,
      title: 'Cloud Infrastructure Lead',
      company: 'Atlas',
      location: 'London, UK',
      workType: 'Onsite',
      experienceLevel: 'Senior',
      minYears: 6,
      description: 'Kubernetes, Terraform, Go, Kafka',
      requiredSkills: ['Kubernetes', 'Terraform', 'Go', 'Kafka', 'AWS'],
      preferredSkills: ['Spark'],
    },
  );
  assert.ok(highFit.matchScore > lowFit.matchScore);
  assert.equal(highFit.missingSkills.length, 0);
  assert.ok(lowFit.missingSkills.includes('Terraform'));
  assert.ok(highFit.explanation.notes.length >= 2);
});

test('runDeterministicAtsCheck identifies matched and missing keywords with disclaimer', () => {
  const result = runDeterministicAtsCheck(
    SAMPLE_CANDIDATE_RESUME,
    '',
    'Looking for React, TypeScript, PostgreSQL, Kubernetes, and Terraform experience.',
    ['React', 'TypeScript', 'PostgreSQL', 'Kubernetes', 'Terraform'],
  );
  assert.ok(result.score >= 50 && result.score <= 98);
  assert.ok(result.matchedKeywords.includes('React'));
  assert.ok(result.missingKeywords.includes('Terraform'));
  const allReturned = [...result.matchedKeywords, ...result.missingKeywords].map((k) => k.toLowerCase());
  assert.equal(new Set(allReturned).size, allReturned.length);
  assert.equal(allReturned.includes('and'), false);
  assert.equal(allReturned.includes('for'), false);
  assert.match(result.disclaimer, /proprietary/i);
});

test('parseResumeTextLocally extracts contact details, skills, experience, and education', () => {
  const sampleText = `
Aarav Sharma
Backend Software Engineer
aarav@example.com | +91 98765 43210 | Bengaluru, India
linkedin.com/in/aaravsharma

Summary
Backend engineer specializing in distributed APIs and PostgreSQL systems.

Skills
Python, FastAPI, PostgreSQL, Redis, Docker

Experience
Software Engineer — PayScale Inc (2022 – Present)
- Built payment webhook ingestion handling 50k events/day.
- Reduced database CPU load by 35% through indexing.

Education
B.E. Computer Science — RV College of Engineering, 2021
  `.trim();

  const parsed = parseResumeTextLocally(sampleText);
  assert.equal(parsed.fullName, 'Aarav Sharma');
  assert.equal(parsed.email, 'aarav@example.com');
  assert.ok(parsed.skills.includes('FastAPI'));
  assert.equal(parsed.experience.length, 1);
  assert.equal(parsed.experience[0].bullets.length, 2);
  assert.equal(parsed.education.length, 1);
});

test('isIndiaLocation accepts Indian cities and Remote (India) while rejecting foreign locations', () => {
  assert.equal(isIndiaLocation('Bengaluru, India'), true);
  assert.equal(isIndiaLocation('Hyderabad'), true);
  assert.equal(isIndiaLocation('Remote (India)'), true);
  assert.equal(isIndiaLocation('Gurugram, India'), true);
  assert.equal(isIndiaLocation('London, UK'), false);
  assert.equal(isIndiaLocation('San Francisco, USA'), false);
  assert.equal(isIndiaLocation('Remote (Global / APAC)'), false);
});
