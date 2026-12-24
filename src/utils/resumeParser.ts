import type { ParsedResumeData } from '../db/schema.ts';

const SECTION_HEADERS: Record<string, string> = {
  summary: 'summary',
  profile: 'summary',
  objective: 'summary',
  'professional summary': 'summary',
  skills: 'skills',
  'technical skills': 'skills',
  'core competencies': 'skills',
  experience: 'experience',
  'work experience': 'experience',
  employment: 'experience',
  'professional experience': 'experience',
  education: 'education',
  academics: 'education',
  projects: 'projects',
  'key projects': 'projects',
  'selected projects': 'projects',
};

function cleanHeaderLine(line: string): string {
  return line
    .trim()
    .toLowerCase()
    .replace(/[:\-_]+$/, '')
    .trim();
}

export function parseResumeTextLocally(rawText: string, fallbackName = ''): ParsedResumeData {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim());

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i);

  const sections: Record<string, string[]> = {
    header: [],
    summary: [],
    skills: [],
    experience: [],
    education: [],
    projects: [],
  };

  let currentSection = 'header';
  for (const line of lines) {
    if (!line) continue;
    const normalized = cleanHeaderLine(line);
    if (SECTION_HEADERS[normalized]) {
      currentSection = SECTION_HEADERS[normalized];
      continue;
    }
    sections[currentSection].push(line);
  }

  const headerLines = sections.header.filter(
    (l) => !l.includes('@') && !l.toLowerCase().includes('linkedin.com') && !l.toLowerCase().includes('github.com'),
  );
  const fullName = headerLines[0] || fallbackName || 'Candidate';
  const headline = headerLines[1] && headerLines[1].length < 80 ? headerLines[1] : '';

  const locationLine = sections.header.find((l) =>
    /(?:bengaluru|bangalore|mumbai|delhi|hyderabad|chennai|pune|san francisco|new york|london|seattle|austin|remote|india|usa|uk|canada)/i.test(
      l,
    ),
  );

  const skills = sections.skills
    .join(', ')
    .split(/[,•|;]+/)
    .map((s) => s.replace(/^[-*]\s*/, '').trim())
    .filter((s) => s.length >= 2 && s.length <= 40);

  const uniqueSkills = Array.from(new Set(skills));

  const experience: ParsedResumeData['experience'] = [];
  let activeExp: ParsedResumeData['experience'][number] | null = null;
  for (const line of sections.experience) {
    if (/^[-•*]\s+/.test(line)) {
      const bullet = line.replace(/^[-•*]\s+/, '').trim();
      if (!activeExp) {
        activeExp = { role: 'Experience Role', company: '', location: '', dates: '', bullets: [] };
        experience.push(activeExp);
      }
      if (bullet) activeExp.bullets.push(bullet);
    } else {
      const dateMatch = line.match(/(\b(?:19|20)\d{2}\b\s*(?:[-–—to]+\s*(?:Present|Current|(?:19|20)\d{2}))?)/i);
      const parts = line
        .replace(dateMatch ? dateMatch[0] : '', '')
        .split(/\s*[—–|@-]\s*/)
        .map((p) => p.replace(/[()]/g, '').trim())
        .filter(Boolean);

      activeExp = {
        role: parts[0] || line,
        company: parts[1] || '',
        location: parts[2] || '',
        dates: dateMatch ? dateMatch[0].trim() : '',
        bullets: [],
      };
      experience.push(activeExp);
    }
  }

  const education: ParsedResumeData['education'] = sections.education.map((line) => {
    const yearMatch = line.match(/\b(?:19|20)\d{2}\b(?:\s*[-–]\s*(?:(?:19|20)\d{2}|Present))?/);
    const cleaned = line.replace(yearMatch ? yearMatch[0] : '', '').trim();
    const parts = cleaned.split(/\s*[—–|,-]\s*/).filter(Boolean);
    return {
      degree: parts[0] || cleaned,
      institution: parts[1] || '',
      year: yearMatch ? yearMatch[0] : '',
      details: parts.slice(2).join(', '),
    };
  });

  const projects: ParsedResumeData['projects'] = [];
  for (let i = 0; i < sections.projects.length; i++) {
    const line = sections.projects[i];
    if (/^[-•*]\s+/.test(line) && projects.length > 0) {
      projects[projects.length - 1].description += ` ${line.replace(/^[-•*]\s+/, '')}`;
      continue;
    }
    const stackMatch = line.match(/\[([^\]]+)\]/);
    const name = line.replace(/\[[^\]]+\]/, '').replace(/\([^)]*\)/, '').trim();
    projects.push({
      name: name || line,
      stack: stackMatch ? stackMatch[1] : '',
      link: '',
      description: '',
    });
  }

  return {
    fullName,
    headline,
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0] : '',
    location: locationLine ? locationLine.split('|').find((p) => /(?:bengaluru|bangalore|mumbai|delhi|hyderabad|chennai|pune|san francisco|new york|london|seattle|austin|remote|india|usa|uk|canada)/i.test(p))?.trim() || '' : '',
    linkedin: linkedinMatch ? linkedinMatch[0] : '',
    portfolio: githubMatch ? githubMatch[0] : '',
    summary: sections.summary.join(' ').trim(),
    skills: uniqueSkills,
    experience,
    education,
    projects,
  };
}
