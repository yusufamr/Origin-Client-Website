import { useRef, useState, useEffect } from 'react';
import type { PortfolioItem } from '../../lib/dataStore';
import { splitDescription } from '../../lib/portfolioText';

const MAX_SIZE_BYTES = 5 * 1024 * 1024;

interface PortfolioFormState {
  descriptionEn: string;
  descriptionAr: string;
  date: string;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function formToData(form: PortfolioFormState): FormData {
  const data = new FormData();
  data.append('descriptionEn', form.descriptionEn.trim());
  data.append('descriptionAr', form.descriptionAr.trim());
  data.append('date', form.date);
  return data;
}

export default function PortfolioManager() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [addForm, setAddForm] = useState<PortfolioFormState>({ descriptionEn: '', descriptionAr: '', date: today() });
  // Chosen files keyed by preview URL; addPhotos holds the URLs in display order.
  const [addPhotos, setAddPhotos] = useState<string[]>([]);
  const addFiles = useRef(new Map<string, File>());
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState(false);

  async function loadItems() {
    setLoading(true);
    try {
      const res = await fetch('/api/portfolio/list');
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
        setAuthenticated(true);
      } else {
        setAuthenticated(false);
      }
    } finally {
      setLoading(false);
      setCheckingSession(false);
    }
  }

  useEffect(() => {
    loadItems();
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
      await loadItems();
    } else {
      setLoginError('Incorrect password.');
    }
  }

  function changeAddPhotos(next: string[]) {
    for (const url of addFiles.current.keys()) {
      if (next.includes(url)) continue;
      URL.revokeObjectURL(url);
      addFiles.current.delete(url);
    }
    setAddPhotos(next);
  }

  function handleAddFilesChange(e: React.ChangeEvent<HTMLInputElement>) {
    const urls = Array.from(e.target.files ?? []).map((file) => {
      const url = URL.createObjectURL(file);
      addFiles.current.set(url, file);
      return url;
    });
    // Cleared so the same photo can be chosen again after removing it.
    e.target.value = '';
    setAddPhotos((prev) => [...prev, ...urls]);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddError('');
    setAddSuccess(false);

    const files = addPhotos.flatMap((url) => addFiles.current.get(url) ?? []);
    if (files.length === 0) {
      setAddError('Please select at least one photo.');
      return;
    }
    if (files.some((f) => f.size > MAX_SIZE_BYTES)) {
      setAddError('Each image must be under 5MB.');
      return;
    }
    if (!addForm.descriptionAr.trim() || !addForm.descriptionEn.trim()) {
      setAddError('Both Arabic and English descriptions are required.');
      return;
    }

    const data = formToData(addForm);
    files.forEach((f) => data.append('images', f));

    setAddSubmitting(true);
    try {
      const res = await fetch('/api/portfolio/add', { method: 'POST', body: data });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Upload failed.');
      }
      setAddSuccess(true);
      setAddForm({ descriptionEn: '', descriptionAr: '', date: today() });
      changeAddPhotos([]);
      await loadItems();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setAddSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Are you sure you want to delete this portfolio item?')) return;
    await fetch('/api/portfolio/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    await loadItems();
  }

  if (checkingSession) {
    return <p className="text-slate-500">Loading...</p>;
  }

  if (!authenticated) {
    return (
      <form onSubmit={handleLogin} className="max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label htmlFor="admin-password" className="block text-sm font-medium text-slate-700">
            Admin Password
          </label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>
        {loginError && <p className="text-sm text-red-600">{loginError}</p>}
        <button
          type="submit"
          className="w-full rounded-full bg-brand-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
        >
          Unlock
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-12">
      <section>
        <h2 className="text-lg font-bold text-slate-900">Add New Portfolio Item</h2>
        <form onSubmit={handleAdd} className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label htmlFor="images" className="block text-sm font-medium text-slate-700">
              Photos (JPG, PNG, or WebP — max 5MB each, at least one required)
            </label>
            <input
              id="images"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleAddFilesChange}
              className="mt-1.5 block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
            />
            {addPhotos.length > 0 && (
              <div className="mt-3">
                <PhotoOrder photos={addPhotos} onChange={changeAddPhotos} />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="descriptionAr" className="block text-sm font-medium text-slate-700">
              Description (Arabic): the first line is the project title
            </label>
            <textarea
              id="descriptionAr"
              value={addForm.descriptionAr}
              onChange={(e) => setAddForm((f) => ({ ...f, descriptionAr: e.target.value }))}
              dir="rtl"
              required
              rows={6}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label htmlFor="descriptionEn" className="block text-sm font-medium text-slate-700">
              Description (English): the first line is the project title
            </label>
            <textarea
              id="descriptionEn"
              value={addForm.descriptionEn}
              onChange={(e) => setAddForm((f) => ({ ...f, descriptionEn: e.target.value }))}
              required
              rows={6}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label htmlFor="date" className="block text-sm font-medium text-slate-700">
              Date
            </label>
            <input
              id="date"
              type="date"
              value={addForm.date}
              onChange={(e) => setAddForm((f) => ({ ...f, date: e.target.value }))}
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          {addError && <p className="text-sm text-red-600">{addError}</p>}
          {addSuccess && <p className="text-sm text-green-700">Portfolio item added successfully.</p>}

          <button
            type="submit"
            disabled={addSubmitting}
            className="w-full rounded-full bg-brand-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {addSubmitting ? 'Uploading...' : 'Add Item'}
          </button>
        </form>
      </section>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Manage Existing Items ({items.length})</h2>
          <button
            type="button"
            onClick={loadItems}
            disabled={loading}
            className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-700 hover:border-brand-600 hover:text-brand-700 disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {items.length === 0 ? (
          <p className="mt-4 text-slate-500">No portfolio items yet.</p>
        ) : (
          <div className="mt-4 space-y-6">
            {items.map((item) => (
              <PortfolioItemEditor key={item.id} item={item} onSaved={loadItems} onDelete={() => handleDelete(item.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

interface PhotoOrderProps {
  photos: string[];
  onChange: (photos: string[]) => void;
}

/** Photo thumbnails with controls for the order. The first photo is the main one. */
function PhotoOrder({ photos, onChange }: PhotoOrderProps) {
  function moveTo(from: number, to: number) {
    const next = [...photos];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }

  const control =
    'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-600 hover:text-brand-700 disabled:opacity-40';

  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {photos.map((photo, index) => (
        <li
          key={photo}
          className={`overflow-hidden rounded-xl border bg-white ${index === 0 ? 'border-accent-500 ring-2 ring-accent-500' : 'border-slate-200'}`}
        >
          <img src={photo} alt={`Photo ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
          <div className="flex flex-wrap items-center gap-1.5 p-2">
            {index === 0 ? (
              <span className="w-full rounded-lg bg-accent-500 px-2.5 py-1.5 text-center text-xs font-bold text-brand-950">Main photo</span>
            ) : (
              <button type="button" onClick={() => moveTo(index, 0)} className={`${control} w-full`}>
                Set as main
              </button>
            )}
            <button type="button" onClick={() => moveTo(index, index - 1)} disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`} className={control}>
              ←
            </button>
            <button type="button" onClick={() => moveTo(index, index + 1)} disabled={index === photos.length - 1} aria-label={`Move photo ${index + 1} later`} className={control}>
              →
            </button>
            <button
              type="button"
              onClick={() => onChange(photos.filter((p) => p !== photo))}
              aria-label={`Remove photo ${index + 1}`}
              className="ms-auto rounded-lg px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              Remove
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

interface PortfolioItemEditorProps {
  item: PortfolioItem;
  onSaved: () => Promise<void>;
  onDelete: () => void;
}

function PortfolioItemEditor({ item, onSaved, onDelete }: PortfolioItemEditorProps) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PortfolioFormState>({
    descriptionEn: item.descriptionEn,
    descriptionAr: item.descriptionAr,
    date: item.date,
  });
  const [photos, setPhotos] = useState(item.images);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const newFilesRef = useRef<HTMLInputElement>(null);

  function toggleEditing() {
    // Start from the saved values, so a cancelled edit leaves nothing behind.
    setForm({ descriptionEn: item.descriptionEn, descriptionAr: item.descriptionAr, date: item.date });
    setPhotos(item.images);
    setSaveError('');
    setEditing((v) => !v);
  }

  async function handleSave() {
    setSaveError('');
    if (!form.descriptionEn.trim() || !form.descriptionAr.trim() || !form.date) {
      setSaveError('Both descriptions and a date are required.');
      return;
    }

    const newFiles = Array.from(newFilesRef.current?.files ?? []);
    if (photos.length + newFiles.length === 0) {
      setSaveError('A project needs at least one photo.');
      return;
    }
    if (newFiles.some((f) => f.size > MAX_SIZE_BYTES)) {
      setSaveError('Each image must be under 5MB.');
      return;
    }

    const data = formToData(form);
    data.append('id', item.id);
    data.append('keepImages', JSON.stringify(photos));
    newFiles.forEach((f) => data.append('newImages', f));

    setSaving(true);
    try {
      const res = await fetch('/api/portfolio/update', { method: 'POST', body: data });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to save changes.');
      }
      if (newFilesRef.current) newFilesRef.current.value = '';
      setEditing(false);
      await onSaved();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{splitDescription(item.descriptionEn).title}</p>
          <p className="mt-1 text-sm text-slate-500" dir="rtl">
            {splitDescription(item.descriptionAr).title}
          </p>
          <p className="mt-2 text-xs text-slate-400">{item.date}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={toggleEditing} className="rounded-full border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-brand-600 hover:text-brand-700">
            {editing ? 'Cancel' : 'Edit'}
          </button>
          <button type="button" onClick={onDelete} className="rounded-full border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50">
            Delete
          </button>
        </div>
      </div>

      <div className="mt-4">
        {editing ? (
          <PhotoOrder photos={photos} onChange={setPhotos} />
        ) : (
          <div className="grid grid-cols-4 gap-2 md:grid-cols-8">
            {item.images.map((img) => (
              <img key={img} src={img} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div className="mt-6 space-y-4 border-t border-slate-100 pt-6">
          <div>
            <label className="block text-sm font-medium text-slate-700">Description (Arabic)</label>
            <textarea
              value={form.descriptionAr}
              onChange={(e) => setForm((f) => ({ ...f, descriptionAr: e.target.value }))}
              dir="rtl"
              rows={10}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Description (English)</label>
            <textarea
              value={form.descriptionEn}
              onChange={(e) => setForm((f) => ({ ...f, descriptionEn: e.target.value }))}
              rows={10}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label htmlFor={`new-images-${item.id}`} className="block text-sm font-medium text-slate-700">
              Add more photos (optional, placed after the current ones)
            </label>
            <input
              id={`new-images-${item.id}`}
              ref={newFilesRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="mt-1.5 block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
            />
          </div>

          {saveError && <p className="text-sm text-red-600">{saveError}</p>}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full rounded-full bg-brand-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}
    </div>
  );
}
