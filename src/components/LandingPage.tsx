import { ArrowRight, Check, FileText, ShieldCheck, Briefcase, Compass } from 'lucide-react';
import type { JobListing } from '../types/app.ts';

interface LandingPageProps {
  jobs: JobListing[];
  isSignedIn: boolean;
  onEnterWorkspace: (section?: 'dashboard' | 'resume' | 'ats' | 'jobs') => void;
  onSignIn: () => void;
}

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Upload & Parse Resume',
    body: 'Import a PDF, DOCX, or TXT resume. Review and correct extracted contact details, skills, work history, education, and projects before analysis.',
  },
  {
    num: '02',
    title: 'Analyze & Verify ATS Readiness',
    body: 'Identify grammar issues, vague wording, missing sections, and keyword gaps against a specific job description — without inventing qualifications.',
  },
  {
    num: '03',
    title: 'Match Roles & Close Skill Gaps',
    body: 'Score openings across skills, experience, location, and education with transparent matched and missing requirements plus realistic study roadmaps.',
  },
  {
    num: '04',
    title: 'Review, Approve & Track',
    body: 'Generate tailored cover letters, review every application package explicitly, submit through authorized integrations or guided portals, and log progress.',
  },
];

export function LandingPage({ jobs, isSignedIn, onEnterWorkspace, onSignIn }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            HireSmart AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]" aria-label="Primary">
            <a href="#workflow" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#capabilities" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#openings" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Job Board
            </a>
            <a href="#principles" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Privacy
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onEnterWorkspace('dashboard')}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSignedIn ? 'Open Workspace' : 'Launch Studio'}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Asymmetric Hero Split */}
        <section className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:px-8 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-[#0F766E]">
                One Resume. Smarter Job Matches. Better Applications.
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-[#0F172A]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', lineHeight: 1.08, textWrap: 'balance' }}
              >
                Refine your resume truthfully and apply with full clarity.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569]">
                Upload a PDF or DOCX resume to uncover grammar, clarity, and ATS keyword gaps, compare your verified skills against open roles, draft grounded cover letters, and track every application in one calm workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('resume')}
                  className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Analyze a Resume
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                {!isSignedIn ? (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('jobs')}
                    className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Explore Matched Roles
                  </button>
                )}
              </div>

              <p className="mt-6 text-xs text-[#64748B]">
                PDF, DOCX &amp; TXT parsing · Factual wording checks · Explicit approval before submission
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#E2E8F0]">
                <img
                  src="/src/assets/images/hero_career_workspace_1798117347303.jpg"
                  alt="Clean daylight desk with laptop and printed resume documents"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F172A]/80 via-[#0F172A]/35 to-transparent p-6 text-white">
                  <p className="font-mono text-xs tabular-nums text-white/85">
                    Cloud SQL PostgreSQL · Live Gemini Resume Analysis
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold leading-snug">
                    Every edit stays under your control. Every claim stays grounded in your history.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column workflow strip below hero split */}
          <div id="workflow" className="mt-14 grid grid-cols-1 gap-6 border-t border-[#E2E8F0] pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="flex flex-col">
                <span className="font-mono text-xs font-medium tabular-nums text-[#0F766E]">
                  {step.num}
                </span>
                <h2 className="mt-2 font-display text-base font-semibold text-[#0F172A]">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="border-t border-[#E2E8F0] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]" style={{ textWrap: 'balance' }}>
                Built for accuracy from first draft to final offer
              </h2>
              <p className="mt-3 text-base text-[#475569]">
                Instead of opaque scores or auto-spam bots, HireSmart AI shows the exact checks performed, skills matched, and documents attached to each role.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <article className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] p-6 lg:col-span-2">
                <div>
                  <FileText className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-[#0F172A]">
                    Side-by-Side Resume Correction &amp; Export
                  </h3>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#475569]">
                    Inspect spelling and grammar notes, passive bullet wording, and missing sections. Accept or reject each proposed edit individually, switch between two clean single-column templates, and export real DOCX or PDF files immediately.
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-sm">
                  <span className="text-[#475569]">Supported formats: PDF · DOCX · TXT</span>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('resume')}
                    className="font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Resume Studio
                  </button>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] p-6">
                <div>
                  <Compass className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-[#0F172A]">
                    Transparent ATS Report
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                    Compare your resume directly with any target job description to verify section headings, readability, measurable impact, and keyword overlap.
                  </p>
                </div>
                <div className="mt-6 border-t border-[#E2E8F0] pt-4">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('ats')}
                    className="text-sm font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Run ATS Check
                  </button>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] p-6">
                <div>
                  <Briefcase className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-[#0F172A]">
                    Explainable Job Matching
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                    See weighted fit across core skills, years of experience, location preference, and education — alongside a learning plan for missing skills.
                  </p>
                </div>
                <div className="mt-6 border-t border-[#E2E8F0] pt-4">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('jobs')}
                    className="text-sm font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Browse Openings
                  </button>
                </div>
              </article>

              <article className="flex flex-col justify-between overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] lg:col-span-2">
                <div className="grid grid-cols-1 sm:grid-cols-5 h-full">
                  <div className="flex flex-col justify-between p-6 sm:col-span-3">
                    <div>
                      <ShieldCheck className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
                      <h3 className="mt-4 font-display text-xl font-semibold text-[#0F172A]">
                        Responsible Assisted &amp; Authorized Applications
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                        Partner roles support review-then-submit workflows via authorized APIs. External portals guide you through clean manual submission without bypassing access controls or CAPTCHAs.
                      </p>
                    </div>
                    <ul className="mt-5 space-y-1.5 text-sm text-[#334155]">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                        Explicit candidate approval required for every submission
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                        Full status tracker from Draft through Interview and Offer
                      </li>
                    </ul>
                  </div>
                  <div className="hidden sm:block sm:col-span-2 bg-[#E2E8F0]">
                    <img
                      src="/src/assets/images/resume_review_flatlay_1798117347100.jpg"
                      alt="Printed resume sheets arranged with a pen on pale stone"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Live Openings Preview */}
        <section id="openings" className="border-t border-[#E2E8F0] bg-[#F8F9FA] py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
                  Active India openings ready for matching
                </h2>
                <p className="mt-1.5 text-sm text-[#475569]">
                  India-only partner feeds and career portals stored live in PostgreSQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterWorkspace('jobs')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                View all {jobs.length} roles
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8F9FA] text-xs font-medium text-[#475569]">
                  <tr>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Company</th>
                    <th className="px-5 py-3">Location</th>
                    <th className="px-5 py-3">Source</th>
                    <th className="px-5 py-3 text-right">Experience</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {jobs.slice(0, 4).map((job) => (
                    <tr key={job.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[#0F172A]">{job.title}</td>
                      <td className="px-5 py-3.5 text-[#334155]">{job.company}</td>
                      <td className="px-5 py-3.5 text-[#475569]">
                        {job.location} · {job.workType}
                      </td>
                      <td className="px-5 py-3.5 text-[#64748B]">
                        {job.submissionChannel === 'authorized_api' ? 'Partner API' : 'Guided Portal'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-[#475569]">
                        {job.minYears}+ yrs
                      </td>
                    </tr>
                  ))}
                  {jobs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-sm text-[#64748B]">
                        Loading open listings from database...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Privacy & Responsible Automation Strip */}
        <section id="principles" className="border-t border-[#E2E8F0] bg-white py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  Private by default
                </h3>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Uploaded resumes and application notes are isolated to your signed-in account, and you can delete your stored data in one click.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  Factual AI assistance
                </h3>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Analysis improves clarity and wording without inventing degrees, employers, tools, or fabricated metrics.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  No unauthorized scraping
                </h3>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Job listings come from permitted partner feeds or user-imported URLs, and submissions always follow employer terms.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-[#F8F9FA] py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <p className="font-medium text-[#334155]">
            HireSmart AI · One Resume. Smarter Job Matches. Better Applications.
          </p>
          <p>
            ATS checks evaluate structure and keyword overlap — they do not claim to replicate every employer’s proprietary screening software.
          </p>
        </div>
      </footer>
    </div>
  );
}
