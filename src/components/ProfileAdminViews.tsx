import { useEffect, useState } from 'react';
import { LogOut, Trash2 } from 'lucide-react';
import type { UserProfileRecord, UserRecord } from '../types/app.ts';

interface ProfileViewProps {
  user: UserRecord | null;
  profile: UserProfileRecord;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveProfile: (data: UserProfileRecord & { name: string }) => Promise<void>;
  onDeleteAllData: () => Promise<void>;
}

export function ProfileView({
  user,
  profile,
  isSignedIn,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onDeleteAllData,
}: ProfileViewProps) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(profile.phone);
  const [location, setLocation] = useState(profile.location);
  const [experienceYears, setExperienceYears] = useState(profile.experienceYears);
  const [rolesText, setRolesText] = useState(profile.preferredRoles.join(', '));
  const [workType, setWorkType] = useState<UserProfileRecord['workTypePreference']>(profile.workTypePreference);
  const [summary, setSummary] = useState(profile.summary);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setPhone(profile.phone);
    setLocation(profile.location);
    setExperienceYears(profile.experienceYears);
    setRolesText(profile.preferredRoles.join(', '));
    setWorkType(profile.workTypePreference);
    setSummary(profile.summary);
  }, [user, profile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      await onSaveProfile({
        name: name.trim(),
        phone: phone.trim(),
        location: location.trim(),
        experienceYears: Number(experienceYears) || 0,
        preferredRoles: rolesText
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean),
        workTypePreference: workType,
        summary: summary.trim(),
      });
      setMsg(isSignedIn ? 'Profile preferences saved to PostgreSQL.' : 'Preferences updated for this preview session.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            Profile &amp; Privacy
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Set your career preferences for job matching and control your stored data.
          </p>
        </div>
        {isSignedIn ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] cursor-pointer"
          >
            Sign in with Google
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-5">
        <div className="flex items-center gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] font-display text-lg font-semibold text-[#0F766E]">
            {(user?.name || name || 'U').trim().charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-display text-base font-semibold text-[#0F172A]">
              {isSignedIn ? user?.name : name || 'Guest Candidate'}
            </p>
            <p className="text-xs text-[#64748B]">
              {isSignedIn ? user?.email : 'Sign in with Google to save your account data'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-name" className="block text-xs font-medium text-[#334155]">Display name</label>
            <input
              id="pf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-phone" className="block text-xs font-medium text-[#334155]">Phone number</label>
            <input
              id="pf-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-loc" className="block text-xs font-medium text-[#334155]">Preferred location</label>
            <input
              id="pf-loc"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Bengaluru, India"
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-yrs" className="block text-xs font-medium text-[#334155]">Years exp.</label>
              <input
                id="pf-yrs"
                type="number"
                min={0}
                max={60}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pf-wt" className="block text-xs font-medium text-[#334155]">Work type</label>
              <select
                id="pf-wt"
                value={workType}
                onChange={(e) => setWorkType(e.target.value as UserProfileRecord['workTypePreference'])}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              >
                <option value="Any">Any</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Onsite">Onsite</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="pf-roles" className="block text-xs font-medium text-[#334155]">Preferred roles (comma separated)</label>
          <input
            id="pf-roles"
            value={rolesText}
            onChange={(e) => setRolesText(e.target.value)}
            placeholder="Full Stack Engineer, Backend Engineer, Product Engineer"
            className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="pf-summary" className="block text-xs font-medium text-[#334155]">Career objective</label>
          <textarea
            id="pf-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
          />
        </div>

        {err && <p className="text-sm text-[#B91C1C]" role="alert">{err}</p>}
        {msg && <p className="text-sm text-[#15803D]">{msg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-[#0F766E] px-5 py-2 text-sm font-medium text-white hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Data Privacy Controls */}
      <section className="rounded-lg border border-[#FECACA] bg-white p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-[#991B1B]">
          Delete personal data
        </h3>
        <p className="text-sm text-[#475569]">
          Permanently remove your saved resumes, analysis reports, cover letters, profile preferences, and application tracker records.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            disabled={!isSignedIn}
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#FCA5A5] px-4 py-2 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-45 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete My Stored Data
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={async () => {
                await onDeleteAllData();
                setConfirmDelete(false);
                setMsg('Your stored personal records have been deleted.');
              }}
              className="rounded-md bg-[#B91C1C] px-4 py-2 text-sm font-medium text-white hover:bg-[#991B1B] cursor-pointer"
            >
              Confirm Permanent Deletion
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-md border border-[#CBD5E1] px-4 py-2 text-sm font-medium text-[#334155] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
