import { GoogleGenAI } from '@google/genai';
import type {
  AnalysisCheckItem,
  AnalysisSuggestionItem,
  GrammarIssueItem,
  ParsedResumeData,
} from '../db/schema.ts';

let client: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('AI analysis service is not configured. Check your API key in Settings > Secrets.');
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return client;
}

const FACTUAL_SYSTEM_GUARD =
  'You are HireSmart AI, a strict, truthful career editor. NEVER invent employers, degrees, certifications, dates, tools, or metrics that do not appear in the provided candidate resume. Only improve wording, clarity, grammar, structure, and keyword visibility for facts the candidate already holds.';

function safeJsonParse<T>(raw: string | undefined, fallbackError: string): T {
  const text = raw?.trim();
  if (!text) throw new Error(fallbackError);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(fallbackError);
  }
}

export async function analyzeResumeWithAi(
  resume: ParsedResumeData,
  targetJobDescription = '',
): Promise<{
  score: number;
  summaryVerdict: string;
  checks: AnalysisCheckItem[];
  grammarIssues: GrammarIssueItem[];
  missingSections: string[];
  formattingConcerns: string[];
  suggestions: AnalysisSuggestionItem[];
}> {
  const ai = getAiClient();
  const prompt = [
    'Analyze this resume objectively and return actionable feedback.',
    targetJobDescription
      ? `Compare it against this target job description:\n${targetJobDescription.slice(0, 3000)}`
      : 'Evaluate general ATS readiness, grammar, readability, and bullet strength.',
    `Candidate resume JSON:\n${JSON.stringify(resume).slice(0, 9000)}`,
    'Produce 3–6 concrete wording rewrite suggestions based strictly on existing experience without inventing numbers or employers.',
  ].join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: FACTUAL_SYSTEM_GUARD,
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          score: { type: 'integer', description: 'Readiness score from 0 to 100' },
          summaryVerdict: { type: 'string', description: 'Concise 2-sentence editorial summary' },
          checks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                status: { type: 'string', enum: ['pass', 'warn', 'fail'] },
                detail: { type: 'string' },
              },
              required: ['label', 'status', 'detail'],
            },
          },
          grammarIssues: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                issue: { type: 'string' },
                location: { type: 'string' },
                fix: { type: 'string' },
              },
              required: ['issue', 'location', 'fix'],
            },
          },
          missingSections: { type: 'array', items: { type: 'string' } },
          formattingConcerns: { type: 'array', items: { type: 'string' } },
          suggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                section: { type: 'string' },
                original: { type: 'string' },
                suggested: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['id', 'section', 'original', 'suggested', 'reason'],
            },
          },
        },
        required: [
          'score',
          'summaryVerdict',
          'checks',
          'grammarIssues',
          'missingSections',
          'formattingConcerns',
          'suggestions',
        ],
      },
    },
  });

  return safeJsonParse(interaction.output_text, 'Unable to parse AI resume analysis response.');
}

export async function parseResumeWithAi(rawText: string): Promise<ParsedResumeData> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'Extract structured resume data strictly from the provided text. Leave missing fields empty strings or empty arrays. Do not fabricate anything.',
    input: `Parse the following raw resume text into clean JSON fields:\n\n${rawText.slice(0, 12000)}`,
    store: false,
    generation_config: { thinking_level: 'minimal' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          fullName: { type: 'string' },
          headline: { type: 'string' },
          email: { type: 'string' },
          phone: { type: 'string' },
          location: { type: 'string' },
          linkedin: { type: 'string' },
          portfolio: { type: 'string' },
          summary: { type: 'string' },
          skills: { type: 'array', items: { type: 'string' } },
          experience: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                role: { type: 'string' },
                company: { type: 'string' },
                location: { type: 'string' },
                dates: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
              },
              required: ['role', 'company', 'location', 'dates', 'bullets'],
            },
          },
          education: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                degree: { type: 'string' },
                institution: { type: 'string' },
                year: { type: 'string' },
                details: { type: 'string' },
              },
              required: ['degree', 'institution', 'year', 'details'],
            },
          },
          projects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                stack: { type: 'string' },
                link: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['name', 'stack', 'link', 'description'],
            },
          },
        },
        required: [
          'fullName',
          'headline',
          'email',
          'phone',
          'location',
          'linkedin',
          'portfolio',
          'summary',
          'skills',
          'experience',
          'education',
          'projects',
        ],
      },
    },
  });

  return safeJsonParse<ParsedResumeData>(
    interaction.output_text,
    'Unable to parse structured resume data from AI.',
  );
}

export async function generateSkillGapPlan(
  candidateSkills: string[],
  missingSkills: string[],
  targetRole: string,
): Promise<{
  overview: string;
  learningTopics: Array<{ skill: string; priority: 'High' | 'Medium' | 'Low'; studyPlan: string }>;
  portfolioProjects: Array<{ title: string; coversSkills: string[]; description: string }>;
}> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are a pragmatic technical career advisor. Provide concrete, realistic learning plans and small portfolio projects to bridge missing skills.',
    input: `Target role: ${targetRole}\nVerified candidate skills: ${candidateSkills.join(', ')}\nMissing skills: ${missingSkills.join(', ')}\nReturn a practical gap-closing plan.`,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          overview: { type: 'string' },
          learningTopics: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                skill: { type: 'string' },
                priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                studyPlan: { type: 'string' },
              },
              required: ['skill', 'priority', 'studyPlan'],
            },
          },
          portfolioProjects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                coversSkills: { type: 'array', items: { type: 'string' } },
                description: { type: 'string' },
              },
              required: ['title', 'coversSkills', 'description'],
            },
          },
        },
        required: ['overview', 'learningTopics', 'portfolioProjects'],
      },
    },
  });

  return safeJsonParse(interaction.output_text, 'Unable to parse skill gap recommendations.');
}

export async function generateCoverLetterWithAi(
  resume: ParsedResumeData,
  jobTitle: string,
  company: string,
  jobDescription: string,
  tone: 'concise' | 'warm' | 'direct',
): Promise<string> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `${FACTUAL_SYSTEM_GUARD} Write a realistic, human-sounding cover letter under 320 words. Avoid cliches like "I am thrilled to apply" or "rockstar". Output only the letter text.`,
    input: `Tone: ${tone}\nRole: ${jobTitle} at ${company}\nJob Description:\n${jobDescription.slice(0, 3500)}\n\nVerified Candidate Resume:\n${JSON.stringify(resume).slice(0, 7000)}`,
    store: false,
    generation_config: { thinking_level: 'low' },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('The AI service returned an empty cover letter.');
  return text;
}
