import { useState } from 'react';
import { Loader2, Copy, Check, Trash2 } from 'lucide-react';
import type { ParsedResumeData } from '../db/schema.ts';
import type { CoverLetterRecord, JobWithMatch } from '../types/app.ts';
import { generateCoverLetterApi } from '../services/api.ts';

interface CoverLetterViewProps {
  resume: ParsedResumeData;
  jobs: JobWithMatch[];
  coverLetters: CoverLetterRecord[];
  initialJobId?: number | null;
  isSignedIn: boolean;
  onSaveLetter: (payload: {
    id?: number;
    jobId: number | null;
    title: string;
    content: string;
    isApproved: boolean;
  }) => Promise<void>;
  onDeleteLetter: (id: number) => Promise<void>;
}

export function CoverLetterView({
  resume,
  jobs,
  coverLetters,
  initialJobId,
  isSignedIn,
  onSaveLetter,
  onDeleteLetter,
}: CoverLetterViewProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(
    initialJobId ? String(initialJobId) : jobs[0] ? String(jobs[0].id) : '',
  );
  const [tone, setTone] = useState<'concise' | 'warm' | 'direct'>('concise');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isApproved, setIsApproved] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const selectedJob = jobs.find((j) => String(j.id) === selectedJobId);

  async function handleGenerate() {
    if (!selectedJob) {
      setError('Select a target job first.');
      return;
    }
    setError('');
    setFeedback('');
    setGenerating(true);
    try {
      const res = await generateCoverLetterApi({
        resume,
        jobTitle: selectedJob.title,
        company: selectedJob.company,
        jobDescription: selectedJob.description,
        tone,
      });
      setEditingId(null);
      setTitle(`${selectedJob.company} — ${selectedJob.title}`);
      setContent(res.content);
      setIsApproved(false);
      setFeedback('Draft generated using verified resume details. Review and edit before approving.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate cover letter.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!content.trim() || content.trim().length < 10) {
      setError('Write or generate cover letter text before saving.');
      return;
    }
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      await onSaveLetter({
        id: editingId ?? undefined,
        jobId: selectedJob?.id ?? null,
        title: title.trim() || (selectedJob ? `${selectedJob.company} — ${selectedJob.title}` : 'Cover Letter'),
        content: content.trim(),
        isApproved,
      });
      setFeedback(isSignedIn ? 'Cover letter saved to your account.' : 'Cover letter saved in this session.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save cover letter.');
    } finally {
      setSaving(false);
    }
  }

  function handleCopy() {
    if (!content.trim()) return;
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
          Cover Letter Studio
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
          Generate concise, job-specific cover letters grounded only in your verified resume history. Edit and approve before attaching to an application.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Saved Letters List */}
        <aside className="rounded-lg border border-[#E2E8F0] bg-white lg:col-span-4 flex flex-col">
          <div className="border-b border-[#E2E8F0] px-5 py-4">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              Saved drafts ({coverLetters.length})
            </h3>
          </div>
          {coverLetters.length === 0 ? (
            <p className="px-5 py-8 text-xs text-[#64748B]">
              No saved letters yet. Select a job on the right and generate your first draft.
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {coverLetters.map((letter) => (
                <li key={letter.id} className="px-5 py-3.5 hover:bg-[#F8F9FA]">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(letter.id);
                        setTitle(letter.title);
                        setContent(letter.content);
                        setIsApproved(letter.isApproved);
                        if (letter.jobId) setSelectedJobId(String(letter.jobId));
                        setFeedback('');
                        setError('');
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="truncate text-sm font-medium text-[#0F172A]">{letter.title}</p>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {letter.isApproved ? 'Approved' : 'Draft'} · {new Date(letter.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${letter.title}`}
                      onClick={() => onDeleteLetter(letter.id)}
                      className="p-1 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Generator & Editor */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-8 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label htmlFor="cl-job" className="block text-xs font-medium text-[#334155]">
                Target role
              </label>
              <select
                id="cl-job"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={String(j.id)}>
                    {j.title} — {j.company}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="cl-tone" className="block text-xs font-medium text-[#334155]">
                Tone
              </label>
              <select
                id="cl-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as 'concise' | 'warm' | 'direct')}
                className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              >
                <option value="concise">Concise</option>
                <option value="warm">Warm</option>
                <option value="direct">Direct</option>
              </select>
            </div>
            <div className="flex items-end sm:col-span-3">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {generating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {generating ? 'Drafting...' : 'Generate Draft'}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="cl-title" className="block text-xs font-medium text-[#334155]">
              Document title
            </label>
            <input
              id="cl-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Northstar Payments — Senior Full Stack Engineer"
              className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <div>
            <label htmlFor="cl-content" className="block text-xs font-medium text-[#334155]">
              Letter content
            </label>
            <textarea
              id="cl-content"
              rows={12}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Generate a tailored draft above or compose your own cover letter..."
              className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm leading-relaxed text-[#0F172A] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={isApproved}
              onChange={(e) => setIsApproved(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0F766E]"
            />
            I have reviewed this letter and confirm all statements are accurate.
          </label>

          {error && <p className="text-sm text-[#B91C1C]" role="alert">{error}</p>}
          {feedback && <p className="text-sm text-[#15803D]">{feedback}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!content.trim()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy Text'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E293B] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Update Draft' : 'Save Cover Letter'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
