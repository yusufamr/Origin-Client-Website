import { useEffect, useState } from 'react';
import { formatStat, parseStats, STAT_KEYS, type StatKey, type Stats } from '../../lib/stats';

const primaryClass =
  'rounded-full bg-brand-600 px-5 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
const inputClass =
  'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-normal focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100';

const LABELS: Record<StatKey, string> = {
  sites: 'Completed sites',
  governorates: 'Governorates',
  reviews: 'Google reviews',
  videos: 'Educational videos',
  videoViews: 'Total video views',
  foundedYear: 'Year founded',
  facebook: 'Facebook followers',
  tiktok: 'TikTok followers',
  instagram: 'Instagram followers',
  youtube: 'YouTube subscribers',
};

export default function StatsManager() {
  // Kept as text while typing; null until loaded (or when logged out).
  const [form, setForm] = useState<Record<StatKey, string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        const { stats } = (await res.json()) as { stats: Stats };
        setForm(Object.fromEntries(STAT_KEYS.map((key) => [key, String(stats[key])])) as Record<StatKey, string>);
      } else if (res.status !== 401) {
        setError('Could not load the numbers. Please refresh the page.');
      }
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        setError('Incorrect password.');
        return;
      }
      setPassword('');
      await load();
    } catch {
      setError('Could not reach the server. Please try again.');
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError('');
    setSaved(false);

    const stats = parseStats(Object.fromEntries(STAT_KEYS.map((key) => [key, Number(form[key])])));
    if (!stats) {
      setError('Every number must be a whole number above 0, and the year must not be in the future.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stats),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) setSaved(true);
      else setError(body.error || 'Failed to save.');
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-slate-500">Loading...</p>;

  const errorMessage = error && <p role="alert" className="text-sm text-red-600">{error}</p>;

  if (!form) {
    return (
      <form onSubmit={handleLogin} className="max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-slate-700">
          Admin Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus className={inputClass} />
        </label>
        {errorMessage}
        <button type="submit" className={`${primaryClass} w-full`}>
          Unlock
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm text-slate-600">
        Type full numbers, for example 265000. The website adds the plus sign and shortens large numbers in both languages.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        {STAT_KEYS.map((key) => {
          const value = Number(form[key]);
          return (
            <div key={key}>
              <label className="block text-sm font-medium text-slate-700">
                {LABELS[key]}
                <input
                  type="number"
                  min={key === 'foundedYear' ? 1900 : 1}
                  step={1}
                  required
                  value={form[key]}
                  onChange={(e) => {
                    const text = e.target.value;
                    setSaved(false);
                    setForm((f) => f && { ...f, [key]: text });
                  }}
                  className={inputClass}
                />
              </label>
              {value > 0 && key !== 'foundedYear' && (
                <p className="mt-1 text-xs text-slate-500">
                  Shown as <bdi>{formatStat(key, value, 'en')}</bdi> / <bdi dir="rtl">{formatStat(key, value, 'ar')}</bdi>
                </p>
              )}
            </div>
          );
        })}
      </div>
      {errorMessage}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={saving} className={primaryClass}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        {saved && <p role="status" className="text-sm font-medium text-green-700">Saved. The website is updated.</p>}
      </div>
    </form>
  );
}
