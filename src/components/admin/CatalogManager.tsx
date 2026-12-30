import { useEffect, useRef, useState } from 'react';
import type { CatalogSection, CatalogService, CatalogTextFields } from '../../lib/catalogStore';

const MAX_SIZE_BYTES = 5 * 1024 * 1024;

const buttonClass =
  'rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-brand-600 hover:text-brand-700 disabled:opacity-40';
const primaryClass =
  'rounded-full bg-brand-600 px-5 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
const dangerClass =
  'rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50';
const inputClass =
  'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-normal focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100';

// Which form is open. Only one at a time.
type OpenForm = { type: 'add-section' | 'edit-section' | 'add-service' } | { type: 'edit-service'; id: string } | null;

export default function CatalogManager() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [sections, setSections] = useState<CatalogSection[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [openForm, setOpenForm] = useState<OpenForm>(null);
  const [error, setError] = useState('');

  const selected = sections.find((s) => s.id === selectedId) ?? sections[0];

  async function load() {
    try {
      const res = await fetch('/api/catalog/list');
      setAuthenticated(res.ok);
      if (res.ok) setSections((await res.json()).sections);
    } finally {
      setCheckingSession(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setPassword('');
      await load();
    } else {
      setLoginError('Incorrect password.');
    }
  }

  async function post(action: 'delete' | 'move', body: Record<string, string>) {
    setError('');
    try {
      const res = await fetch(`/api/catalog/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Something went wrong. Please try again.');
      }
      await load();
    } catch {
      setError('Could not reach the server. Please try again.');
    }
  }

  async function handleSaved(item: CatalogService, isSection: boolean) {
    if (isSection) setSelectedId(item.id);
    setOpenForm(null);
    await load();
  }

  function selectSection(id: string) {
    setSelectedId(id);
    setOpenForm(null);
  }

  if (checkingSession) {
    return <p className="text-slate-500">Loading...</p>;
  }

  if (!authenticated) {
    return (
      <form onSubmit={handleLogin} className="max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-slate-700">
          Admin Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus className={inputClass} />
        </label>
        {loginError && <p className="text-sm text-red-600">{loginError}</p>}
        <button type="submit" className={`${primaryClass} w-full`}>
          Unlock
        </button>
      </form>
    );
  }

  const selectedIndex = selected ? sections.indexOf(selected) : -1;

  return (
    <div>
      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="grid items-start gap-6 md:grid-cols-[260px_1fr]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="px-2 text-lg font-bold">Sections</h2>
          <ul className="mt-3 space-y-1">
            {sections.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => selectSection(section.id)}
                  aria-current={section === selected}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold ${
                    section === selected ? 'bg-brand-100 text-brand-950' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>
                    {section.nameEn}
                    <span className="block font-normal"><bdi>{section.nameAr}</bdi></span>
                  </span>
                  <span className="text-slate-500">{section.services.length}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setOpenForm({ type: 'add-section' })} className={`${buttonClass} mt-3 w-full`}>
            Add section
          </button>
        </aside>

        <div className="min-w-0 space-y-4">
          {openForm?.type === 'add-section' && (
            <EntryForm title="New section" kind="section" onSaved={(i) => handleSaved(i, true)} onCancel={() => setOpenForm(null)} />
          )}

          {selected ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold">
                    {selected.nameEn} / <bdi>{selected.nameAr}</bdi>
                  </h2>
                  <a href={`/en/catalog/${selected.slug}/`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-brand-700 hover:underline">
                    View on website
                  </a>
                </div>
                <div className="flex flex-wrap gap-2">
                  <MoveButtons
                    isFirst={selectedIndex === 0}
                    isLast={selectedIndex === sections.length - 1}
                    name={selected.nameEn}
                    onMove={(direction) => post('move', { sectionId: selected.id, direction })}
                  />
                  <button type="button" onClick={() => setOpenForm({ type: 'edit-section' })} className={buttonClass}>
                    Edit section
                  </button>
                  <button
                    type="button"
                    className={dangerClass}
                    onClick={() => {
                      const count = selected.services.length;
                      if (window.confirm(`Delete "${selected.nameEn}" and the ${count} service(s) inside it? This cannot be undone.`)) {
                        setOpenForm(null);
                        post('delete', { sectionId: selected.id });
                      }
                    }}
                  >
                    Delete section
                  </button>
                </div>
              </div>

              {openForm?.type === 'edit-section' && (
                <EntryForm
                  key={selected.id}
                  title="Edit section"
                  kind="section"
                  entry={selected}
                  onSaved={(i) => handleSaved(i, true)}
                  onCancel={() => setOpenForm(null)}
                />
              )}

              <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-100 pt-5">
                <h3 className="font-bold">Services ({selected.services.length})</h3>
                <button type="button" onClick={() => setOpenForm({ type: 'add-service' })} className={primaryClass}>
                  Add service
                </button>
              </div>

              {openForm?.type === 'add-service' && (
                <EntryForm
                  title="New service"
                  kind="service"
                  sectionId={selected.id}
                  onSaved={(i) => handleSaved(i, false)}
                  onCancel={() => setOpenForm(null)}
                />
              )}

              {selected.services.length === 0 && <p className="mt-4 text-sm text-slate-500">No services in this section yet.</p>}

              <ul className="mt-4 divide-y divide-slate-100">
                {selected.services.map((service, index) => (
                  <li key={service.id} className="py-4">
                    <div className="flex flex-wrap items-center gap-4">
                      {service.image ? (
                        <img src={service.image} alt="" className="h-16 w-20 rounded-lg object-cover" />
                      ) : (
                        <span className="flex h-16 w-20 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">No photo</span>
                      )}
                      <p className="min-w-40 flex-1 font-semibold">
                        {service.nameEn}
                        <span className="block font-normal text-slate-600"><bdi>{service.nameAr}</bdi></span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <MoveButtons
                          isFirst={index === 0}
                          isLast={index === selected.services.length - 1}
                          name={service.nameEn}
                          onMove={(direction) => post('move', { sectionId: selected.id, serviceId: service.id, direction })}
                        />
                        <button type="button" onClick={() => setOpenForm({ type: 'edit-service', id: service.id })} className={buttonClass}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className={dangerClass}
                          onClick={() => {
                            if (window.confirm(`Delete "${service.nameEn}"? This cannot be undone.`)) {
                              post('delete', { sectionId: selected.id, serviceId: service.id });
                            }
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    {openForm?.type === 'edit-service' && openForm.id === service.id && (
                      <EntryForm
                        title="Edit service"
                        kind="service"
                        sectionId={selected.id}
                        entry={service}
                        onSaved={(i) => handleSaved(i, false)}
                        onCancel={() => setOpenForm(null)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="text-slate-500">No sections yet. Add your first one.</p>
          )}
        </div>
      </div>
    </div>
  );
}

interface MoveButtonsProps {
  isFirst: boolean;
  isLast: boolean;
  name: string;
  onMove: (direction: 'up' | 'down') => void;
}

function MoveButtons({ isFirst, isLast, name, onMove }: MoveButtonsProps) {
  return (
    <>
      <button type="button" onClick={() => onMove('up')} disabled={isFirst} aria-label={`Move ${name} up`} className={buttonClass}>
        ↑
      </button>
      <button type="button" onClick={() => onMove('down')} disabled={isLast} aria-label={`Move ${name} down`} className={buttonClass}>
        ↓
      </button>
    </>
  );
}

interface EntryFormProps {
  title: string;
  kind: 'section' | 'service';
  sectionId?: string;
  /** The entry being edited; omit to add a new one. */
  entry?: CatalogService;
  onSaved: (item: CatalogService) => Promise<void>;
  onCancel: () => void;
}

function EntryForm({ title, kind, sectionId, entry, onSaved, onCancel }: EntryFormProps) {
  const [form, setForm] = useState<CatalogTextFields>({
    nameEn: entry?.nameEn ?? '',
    nameAr: entry?.nameAr ?? '',
    descriptionEn: entry?.descriptionEn ?? '',
    descriptionAr: entry?.descriptionAr ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const bind = (key: keyof CatalogTextFields) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = e.target;
      setForm((f) => ({ ...f, [key]: value }));
    },
    required: true,
    className: inputClass,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const file = fileRef.current?.files?.[0];
    if (file && file.size > MAX_SIZE_BYTES) {
      setError('The photo must be under 5MB.');
      return;
    }

    const data = new FormData();
    data.append('kind', kind);
    data.append('id', entry?.id ?? '');
    data.append('sectionId', sectionId ?? '');
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    if (file) data.append('image', file);

    setSaving(true);
    try {
      const res = await fetch('/api/catalog/save', { method: 'POST', body: data });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to save.');
      await onSaved(body.item);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  const labelClass = 'block text-sm font-medium text-slate-700';

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4 rounded-2xl border border-brand-100 bg-brand-50 p-5">
      <h3 className="font-bold">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Name (English)
          <input type="text" {...bind('nameEn')} />
        </label>
        <label className={labelClass}>
          Name (Arabic)
          <input type="text" dir="rtl" {...bind('nameAr')} />
        </label>
        <label className={labelClass}>
          Description (English)
          <textarea rows={3} {...bind('descriptionEn')} />
        </label>
        <label className={labelClass}>
          Description (Arabic)
          <textarea rows={3} dir="rtl" {...bind('descriptionAr')} />
        </label>
      </div>
      <label className={labelClass}>
        {entry?.image ? 'Replace photo (optional)' : 'Photo'} — JPG, PNG, or WebP, max 5MB
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="mt-1.5 block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-700"
        />
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={primaryClass}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className={buttonClass}>
          Cancel
        </button>
      </div>
    </form>
  );
}
