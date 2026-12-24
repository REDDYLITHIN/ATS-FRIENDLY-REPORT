import { useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Loader2, RefreshCw } from 'lucide-react';
import type { ParsedResumeData } from '../db/schema.ts';
import type { JobWithMatch } from '../types/app.ts';
import { runAtsCheckApi } from '../services/api.ts';
import { runDeterministicAtsCheck, type AtsCheckResult } from '../utils/matching.ts';

interface AtsReportViewProps {
  resume: ParsedResumeData;
  extractedText: string;
  activeResumeId: number | null;
  jobs: JobWithMatch[];
}

export function AtsReportView({
  resume,
  extractedText,
  activeResumeId,
  jobs,
}: AtsReportViewProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(jobs[0] ? String(jobs[0].id) : 'custom');
  const [customJd, setCustomJd] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeJob = selectedJobId !== 'custom' ? jobs.find((j) => String(j.id) === selectedJobId) : undefined;
  const targetDescription = activeJob ? activeJob.description : customJd;

  const [result, setResult] = useState<AtsCheckResult>(() =>
    runDeterministicAtsCheck(
      resume,
      extractedText,
      activeJob?.description || '',
      activeJob?.requiredSkills || [],
    ),
  );

  async function handleRunCheck() {
    setError('');
    if (!targetDescription.trim() && selectedJobId === 'custom') {
      setError('Paste a job description or pick one of the listed jobs to run keyword alignment checks.');
      return;
    }
    setLoading(true);
    try {
      const apiRes = await runAtsCheckApi({
        resume,
        rawText: extractedText,
        jobDescription: targetDescription,
        requiredSkills: activeJob?.requiredSkills || [],
        resumeId: activeResumeId,
        targetJobId: activeJob?.id ?? null,
      });
      setResult(apiRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run ATS check.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            ATS Compatibility Report
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Evaluate readability, heading structure, contact formatting, and keyword overlap against a target job description.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunCheck}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          {loading ? 'Checking...' : 'Run ATS Check'}
        </button>
      </div>

      {/* Job Selection */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="ats-job-select" className="block text-xs font-medium text-[#334155]">
              Compare against role
            </label>
            <select
              id="ats-job-select"
              value={selectedJobId}
              onChange={(e) => {
                setSelectedJobId(e.target.value);
                setError('');
              }}
              className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            >
              {jobs.map((job) => (
                <option key={job.id} value={String(job.id)}>
                  {job.title} — {job.company}
                </option>
              ))}
              <option value="custom">Paste custom job description</option>
            </select>
          </div>
          {activeJob && (
            <div className="flex flex-col justify-end text-xs text-[#475569]">
              <p className="font-medium text-[#0F172A]">
                {activeJob.company} · {activeJob.location} · {activeJob.workType}
              </p>
              <p className="mt-1 truncate">
                Required skills: {activeJob.requiredSkills.join(', ')}
              </p>
            </div>
          )}
        </div>

        {selectedJobId === 'custom' && (
          <div>
            <label htmlFor="ats-custom-jd" className="block text-xs font-medium text-[#334155]">
              Job description text
            </label>
            <textarea
              id="ats-custom-jd"
              rows={5}
              value={customJd}
              onChange={(e) => setCustomJd(e.target.value)}
              placeholder="Paste the full job responsibilities and required skills..."
              className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>
        )}

        {error && (
          <p className="text-sm text-[#B91C1C]" role="alert">
            {error}
          </p>
        )}
      </div>

      {/* Results Metrics */}
      <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Structure &amp; Keyword Alignment</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#0F766E]">
            {result.score}%
          </p>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[#E2E8F0]">
            <div
              className="h-1.5 rounded-full bg-[#0F766E] transition-all"
              style={{ width: `${Math.min(100, Math.max(5, result.score))}%` }}
            />
          </div>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Readability Score</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#0F172A]">
            {result.readabilityScore}%
          </p>
          <p className="mt-2 text-xs text-[#475569]">Single-column text extraction check</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Keyword Coverage</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#0F172A]">
            {result.matchedKeywords.length} / {result.matchedKeywords.length + result.missingKeywords.length}
          </p>
          <p className="mt-2 text-xs text-[#475569]">Terms matched in current resume text</p>
        </div>
      </div>

      {/* Checks Table + Keyword Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-[#E2E8F0] bg-white lg:col-span-7">
          <div className="border-b border-[#E2E8F0] px-5 py-4">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Checks performed
            </h3>
          </div>
          <ul className="divide-y divide-[#E2E8F0]">
            {result.checks.map((check, i) => (
              <li key={i} className="flex items-start gap-3 px-5 py-3.5">
                {check.status === 'pass' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                ) : check.status === 'warn' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#0F172A]">{check.label}</span>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        check.status === 'pass'
                          ? 'text-[#15803D]'
                          : check.status === 'warn'
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                      }`}
                    >
                      {check.status === 'pass' ? 'Passed' : check.status === 'warn' ? 'Review' : 'Gap'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#475569]">{check.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5 space-y-6">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              Matched keywords ({result.matchedKeywords.length})
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#15803D]">
              {result.matchedKeywords.length > 0
                ? result.matchedKeywords.join(' · ')
                : 'No matching terms found yet.'}
            </p>
          </div>
          <div className="border-t border-[#E2E8F0] pt-5">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              Missing keywords ({result.missingKeywords.length})
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#B45309]">
              {result.missingKeywords.length > 0
                ? result.missingKeywords.join(' · ')
                : 'Every extracted term appears in your resume.'}
            </p>
            <p className="mt-2 text-xs text-[#64748B]">
              Only add missing keywords if you have real, verifiable hands-on experience with them.
            </p>
          </div>
          <div className="border-t border-[#E2E8F0] pt-4 text-xs leading-relaxed text-[#64748B]">
            {result.disclaimer}
          </div>
        </section>
      </div>
    </div>
  );
}
