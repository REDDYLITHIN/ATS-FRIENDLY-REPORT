import { useMemo, useState } from 'react';
import { Search, Plus, ExternalLink, Loader2, X } from 'lucide-react';
import type { ParsedResumeData } from '../db/schema.ts';
import type { JobListing, JobWithMatch, SkillGapPlan } from '../types/app.ts';
import { runSkillGapApi } from '../services/api.ts';
import { isIndiaLocation } from '../utils/seedData.ts';

interface JobMatchesViewProps {
  resume: ParsedResumeData;
  jobs: JobWithMatch[];
  selectedJob: JobWithMatch | null;
  isSignedIn: boolean;
  onSelectJob: (job: JobWithMatch | null) => void;
  onImportJob: (payload: Omit<JobListing, 'id' | 'externalJobId' | 'createdAt'>) => Promise<void>;
  onStartCoverLetter: (jobId: number) => void;
  onPrepareApplication: (job: JobWithMatch) => void;
}

export function JobMatchesView({
  resume,
  jobs,
  selectedJob,
  isSignedIn,
  onSelectJob,
  onImportJob,
  onStartCoverLetter,
  onPrepareApplication,
}: JobMatchesViewProps) {
  const [query, setQuery] = useState('');
  const [workTypeFilter, setWorkTypeFilter] = useState<'All' | 'Remote' | 'Hybrid' | 'Onsite'>('All');
  const [channelFilter, setChannelFilter] = useState<'all' | 'authorized_api' | 'assisted_portal'>('all');
  const [showImport, setShowImport] = useState(false);
  const [gapPlan, setGapPlan] = useState<SkillGapPlan | null>(null);
  const [gapJobId, setGapJobId] = useState<number | null>(null);
  const [gapLoading, setGapLoading] = useState(false);
  const [gapError, setGapError] = useState('');

  const [importForm, setImportForm] = useState({
    title: '',
    company: '',
    location: '',
    workType: 'Hybrid' as 'Remote' | 'Hybrid' | 'Onsite',
    minYears: 2,
    salaryRange: '',
    requiredSkillsText: '',
    jobUrl: '',
    description: '',
    submissionChannel: 'assisted_portal' as 'authorized_api' | 'assisted_portal',
  });
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((job) => {
      if (workTypeFilter !== 'All' && job.workType !== workTypeFilter) return false;
      if (channelFilter !== 'all' && job.submissionChannel !== channelFilter) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [jobs, query, workTypeFilter, channelFilter]);

  const activeJob = selectedJob && filtered.some((j) => j.id === selectedJob.id)
    ? selectedJob
    : filtered[0] ?? null;

  async function handleSkillGap(job: JobWithMatch) {
    setGapLoading(true);
    setGapError('');
    setGapJobId(job.id);
    try {
      const plan = await runSkillGapApi({
        candidateSkills: resume.skills,
        missingSkills: job.missingSkills,
        targetRole: `${job.title} at ${job.company}`,
      });
      setGapPlan(plan);
    } catch (err) {
      setGapError(err instanceof Error ? err.message : 'Unable to generate skill gap roadmap.');
    } finally {
      setGapLoading(false);
    }
  }

  async function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    setImportError('');
    if (!importForm.title.trim() || !importForm.company.trim() || !importForm.description.trim()) {
      setImportError('Please fill in title, company, and job description.');
      return;
    }
    if (!/^https?:\/\//i.test(importForm.jobUrl.trim())) {
      setImportError('Enter a valid http:// or https:// job posting link.');
      return;
    }
    const loc = importForm.location.trim() || 'Remote (India)';
    if (!isIndiaLocation(loc)) {
      setImportError('Only India-based job locations are supported (e.g., Bengaluru, Hyderabad, Pune, Chennai, Mumbai, Gurugram, Noida, or Remote (India)).');
      return;
    }
    setImporting(true);
    try {
      await onImportJob({
        source: 'Manual Portal Import',
        title: importForm.title.trim(),
        company: importForm.company.trim(),
        location: loc,
        workType: importForm.workType,
        experienceLevel: importForm.minYears >= 4 ? 'Senior' : importForm.minYears >= 2 ? 'Mid-level' : 'Entry',
        minYears: Number(importForm.minYears) || 0,
        salaryRange: importForm.salaryRange.trim() || 'Not listed',
        description: importForm.description.trim(),
        requiredSkills: importForm.requiredSkillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        preferredSkills: [],
        jobUrl: importForm.jobUrl.trim(),
        submissionChannel: importForm.submissionChannel,
      });
      setShowImport(false);
      setImportForm({
        title: '',
        company: '',
        location: '',
        workType: 'Hybrid',
        minYears: 2,
        salaryRange: '',
        requiredSkillsText: '',
        jobUrl: '',
        description: '',
        submissionChannel: 'assisted_portal',
      });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import job posting.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            India Job Finder &amp; Match Analysis
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            India-only openings ranked by skills (58%), experience (20%), location/work type (14%), and education (8%).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowImport(true)}
          className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Import Job Posting
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by role, company, location, or skill..."
            aria-label="Filter job openings"
            className="w-full rounded-md border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-md bg-[#F1F5F9] p-1">
            {(['All', 'Remote', 'Hybrid', 'Onsite'] as const).map((wt) => (
              <button
                key={wt}
                type="button"
                onClick={() => setWorkTypeFilter(wt)}
                className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  workTypeFilter === wt ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {wt}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by submission channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as 'all' | 'authorized_api' | 'assisted_portal')}
            className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155]"
          >
            <option value="all">All sources</option>
            <option value="authorized_api">Authorized Partner API</option>
            <option value="assisted_portal">Assisted Portal</option>
          </select>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-5">
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-8 text-center">
              <p className="text-sm text-[#475569]">No roles match your current filters.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setWorkTypeFilter('All');
                  setChannelFilter('all');
                }}
                className="mt-3 text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            filtered.map((job) => {
              const isSelected = activeJob?.id === job.id;
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => {
                    onSelectJob(job);
                    if (gapJobId !== job.id) setGapPlan(null);
                  }}
                  className={`w-full rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0F766E] bg-[#FFFFFF]'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#F8F9FA]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-[#0F172A]">
                        {job.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#475569]">
                        {job.company} · {job.location}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#0F766E] shrink-0">
                      {job.matchScore}%
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs text-[#64748B]">
                    {job.workType} · {job.salaryRange} ·{' '}
                    {job.submissionChannel === 'authorized_api' ? 'Partner API' : 'Guided Portal'}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {activeJob ? (
            <article className="rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-6">
              <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0F172A]">
                    {activeJob.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#475569]">
                    {activeJob.company} · {activeJob.location} · {activeJob.workType}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Source: {activeJob.source} · {activeJob.salaryRange} · {activeJob.minYears}+ yrs
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="font-mono text-3xl font-semibold tabular-nums text-[#0F766E]">
                    {activeJob.matchScore}%
                  </p>
                  <p className="text-xs text-[#64748B]">Explainable match</p>
                </div>
              </div>

              {/* Match Component Breakdown */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ['Skills', activeJob.explanation.skillScore],
                  ['Experience', activeJob.explanation.experienceScore],
                  ['Location', activeJob.explanation.locationScore],
                  ['Education', activeJob.explanation.educationScore],
                ].map(([label, value]) => (
                  <div key={label as string}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-[#64748B]">{label}</span>
                      <span className="font-mono font-medium tabular-nums text-[#0F172A]">{value}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-[#E2E8F0]">
                      <div
                        className="h-1.5 rounded-full bg-[#0F766E]"
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Matched / Missing Skills */}
              <div className="grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-5 sm:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold text-[#0F172A]">
                    Matched requirements ({activeJob.matchedSkills.length})
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#15803D]">
                    {activeJob.matchedSkills.length > 0
                      ? activeJob.matchedSkills.join(' · ')
                      : 'None matched yet'}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#0F172A]">
                    Missing or underrepresented ({activeJob.missingSkills.length})
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#B45309]">
                    {activeJob.missingSkills.length > 0
                      ? activeJob.missingSkills.join(' · ')
                      : 'All core requirements present'}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#E2E8F0] pt-5">
                <h4 className="text-xs font-semibold text-[#0F172A]">Role description</h4>
                <p className="mt-2 text-sm leading-relaxed text-[#334155]">
                  {activeJob.description}
                </p>
                <a
                  href={activeJob.jobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:underline"
                >
                  Open original posting ({activeJob.source})
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 border-t border-[#E2E8F0] pt-5">
                <button
                  type="button"
                  onClick={() => onPrepareApplication(activeJob)}
                  className="rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Review &amp; Apply
                </button>
                <button
                  type="button"
                  onClick={() => onStartCoverLetter(activeJob.id)}
                  className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Draft Cover Letter
                </button>
                <button
                  type="button"
                  onClick={() => handleSkillGap(activeJob)}
                  disabled={gapLoading}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {gapLoading && gapJobId === activeJob.id && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  Analyze Skill Gap
                </button>
              </div>

              {gapError && gapJobId === activeJob.id && (
                <p className="text-sm text-[#B91C1C]" role="alert">{gapError}</p>
              )}

              {gapPlan && gapJobId === activeJob.id && (
                <div className="border-t border-[#E2E8F0] pt-5 space-y-4">
                  <h4 className="font-display text-base font-semibold text-[#0F172A]">
                    Skill gap study plan
                  </h4>
                  <p className="text-sm text-[#334155]">{gapPlan.overview}</p>
                  {gapPlan.learningTopics.length > 0 && (
                    <ul className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                      {gapPlan.learningTopics.map((item, idx) => (
                        <li key={idx} className="py-3 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-[#0F172A]">{item.skill}</span>
                            <span className="text-xs font-medium text-[#0F766E]">{item.priority} priority</span>
                          </div>
                          <p className="mt-1 text-xs text-[#475569]">{item.studyPlan}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                  {gapPlan.portfolioProjects.length > 0 && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-4">
                      <p className="text-xs font-semibold text-[#0F172A]">Recommended portfolio projects</p>
                      {gapPlan.portfolioProjects.map((proj, idx) => (
                        <div key={idx} className="rounded-md bg-[#F8F9FA] p-3 text-xs">
                          <p className="font-medium text-[#0F172A]">
                            {proj.title} · <span className="text-[#64748B]">{proj.coversSkills.join(', ')}</span>
                          </p>
                          <p className="mt-1 text-[#475569]">{proj.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          ) : null}
        </div>
      </div>

      {/* Import Job Modal */}
      {showImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Import job posting"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Import Job Posting
              </h3>
              <button
                type="button"
                aria-label="Close import modal"
                onClick={() => setShowImport(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              {isSignedIn
                ? 'Imported roles are saved to PostgreSQL with their source URL.'
                : 'Imported roles are added to your current session preview.'}
            </p>
            <form onSubmit={handleImportSubmit} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="imp-title" className="block text-xs font-medium text-[#334155]">Job title</label>
                  <input
                    id="imp-title"
                    required
                    value={importForm.title}
                    onChange={(e) => setImportForm({ ...importForm, title: e.target.value })}
                    className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="imp-company" className="block text-xs font-medium text-[#334155]">Company</label>
                  <input
                    id="imp-company"
                    required
                    value={importForm.company}
                    onChange={(e) => setImportForm({ ...importForm, company: e.target.value })}
                    className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="imp-loc" className="block text-xs font-medium text-[#334155]">Location (India only)</label>
                  <input
                    id="imp-loc"
                    value={importForm.location}
                    onChange={(e) => setImportForm({ ...importForm, location: e.target.value })}
                    placeholder="Bengaluru, India / Remote (India)"
                    className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="imp-wt" className="block text-xs font-medium text-[#334155]">Work type</label>
                  <select
                    id="imp-wt"
                    value={importForm.workType}
                    onChange={(e) => setImportForm({ ...importForm, workType: e.target.value as 'Remote' | 'Hybrid' | 'Onsite' })}
                    className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                  >
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Onsite">Onsite</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="imp-yrs" className="block text-xs font-medium text-[#334155]">Min years</label>
                  <input
                    id="imp-yrs"
                    type="number"
                    min={0}
                    max={25}
                    value={importForm.minYears}
                    onChange={(e) => setImportForm({ ...importForm, minYears: Number(e.target.value) })}
                    className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="imp-url" className="block text-xs font-medium text-[#334155]">Source job URL</label>
                <input
                  id="imp-url"
                  type="url"
                  required
                  value={importForm.jobUrl}
                  onChange={(e) => setImportForm({ ...importForm, jobUrl: e.target.value })}
                  placeholder="https://company.example/careers/role"
                  className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="imp-skills" className="block text-xs font-medium text-[#334155]">Required skills (comma separated)</label>
                <input
                  id="imp-skills"
                  value={importForm.requiredSkillsText}
                  onChange={(e) => setImportForm({ ...importForm, requiredSkillsText: e.target.value })}
                  placeholder="React, TypeScript, PostgreSQL, Docker"
                  className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="imp-desc" className="block text-xs font-medium text-[#334155]">Description</label>
                <textarea
                  id="imp-desc"
                  required
                  rows={4}
                  value={importForm.description}
                  onChange={(e) => setImportForm({ ...importForm, description: e.target.value })}
                  className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              {importError && <p className="text-xs text-[#B91C1C]" role="alert">{importError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="rounded-md border border-[#CBD5E1] px-4 py-2 text-sm font-medium text-[#334155] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                >
                  {importing ? 'Importing...' : 'Save Job Posting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
