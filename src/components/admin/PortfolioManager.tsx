import { useState, useEffect } from 'react';
import type { PhotoAlt, PortfolioItem } from '../../lib/dataStore';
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

/** A photo being edited. New photos have a file, and a preview URL as src. */
interface DraftPhoto {
  src: string;
  file?: File;
  alt: PhotoAlt;
}

function savedPhotos(item: PortfolioItem): DraftPhoto[] {
  return item.images.map((src) => ({ src, alt: item.imageAlts?.[src] ?? { ar: '', en: '' } }));
}

/** Turns chosen files into photos, and clears the input so the same file can be chosen again. */
function takeFiles(input: HTMLInputElement): DraftPhoto[] {
  const photos = Array.from(input.files ?? []).map((file) => ({ src: URL.createObjectURL(file), file, alt: { ar: '', en: '' } }));
  input.value = '';
  return photos;
}

/** Frees the previews of new photos that are in `before` but no longer in `after`. */
function releasePreviews(before: DraftPhoto[], after: DraftPhoto[]) {
  for (const { src, file } of before) {
    if (file && !after.some((photo) => photo.src === src)) URL.revokeObjectURL(src);
  }
}

function photosError(photos: DraftPhoto[]): string {
  if (photos.length === 0) return 'A project needs at least one photo.';
  if (photos.some(({ file }) => file && file.size > MAX_SIZE_BYTES)) return 'Each image must be under 5MB.';
  return '';
}

function formToData(form: PortfolioFormState, photos: DraftPhoto[]): FormData {
  const data = new FormData();
  data.append('descriptionEn', form.descriptionEn.trim());
  data.append('descriptionAr', form.descriptionAr.trim());
  data.append('date', form.date);
  data.append('photos', JSON.stringify(photos.map(({ src, file, alt }) => ({ src: file ? null : src, alt }))));
  photos.forEach(({ file }) => file && data.append('files', file));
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
  const [addPhotos, setAddPhotos] = useState<DraftPhoto[]>([]);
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

  function changeAddPhotos(next: DraftPhoto[]) {
    releasePreviews(addPhotos, next);
    setAddPhotos(next);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddError('');
    setAddSuccess(false);

    const problem = photosError(addPhotos);
    if (problem) {
      setAddError(problem);
      return;
    }
    if (!addForm.descriptionAr.trim() || !addForm.descriptionEn.trim()) {
      setAddError('Both Arabic and English descriptions are required.');
      return;
    }

    const data = formToData(addForm, addPhotos);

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
              onChange={(e) => {
                const added = takeFiles(e.target);
                setAddPhotos((prev) => [...prev, ...added]);
              }}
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
  photos: DraftPhoto[];
  onChange: (photos: DraftPhoto[]) => void;
}

/** Photos with controls for the order and the alt text. The first photo is the main one. */
function PhotoOrder({ photos, onChange }: PhotoOrderProps) {
  function moveTo(from: number, to: number) {
    const next = [...photos];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }

  function setAlt(index: number, lang: keyof PhotoAlt, text: string) {
    onChange(photos.map((photo, i) => (i === index ? { ...photo, alt: { ...photo.alt, [lang]: text } } : photo)));
  }

  const control =
    'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-600 hover:text-brand-700 disabled:opacity-40';

  const altInput =
    'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100';

  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">
        Describe what each photo shows, for example the window type, color, and place. This helps Google and people who can't see the photo. If you leave it empty, the project title is used.
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo, index) => (
          <li
            key={photo.src}
            className={`overflow-hidden rounded-xl border bg-white ${index === 0 ? 'border-accent-500 ring-2 ring-accent-500' : 'border-slate-200'}`}
          >
            <img src={photo.src} alt={`Photo ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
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
                onClick={() => onChange(photos.filter((p) => p.src !== photo.src))}
                aria-label={`Remove photo ${index + 1}`}
                className="ms-auto rounded-lg px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Remove
              </button>
            </div>
            <div className="space-y-2 border-t border-slate-100 p-2 pt-2.5">
              <label className="block text-xs font-medium text-slate-700">
                Photo description (Arabic)
                <input type="text" dir="rtl" maxLength={200} value={photo.alt.ar} onChange={(e) => setAlt(index, 'ar', e.target.value)} className={altInput} />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Photo description (English)
                <input type="text" maxLength={200} value={photo.alt.en} onChange={(e) => setAlt(index, 'en', e.target.value)} className={altInput} />
              </label>
            </div>
          </li>
        ))}
      </ul>
    </div>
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
  const [photos, setPhotos] = useState(() => savedPhotos(item));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  function changePhotos(next: DraftPhoto[]) {
    releasePreviews(photos, next);
    setPhotos(next);
  }

  function toggleEditing() {
    // Start from the saved values, so a cancelled edit leaves nothing behind.
    setForm({ descriptionEn: item.descriptionEn, descriptionAr: item.descriptionAr, date: item.date });
    changePhotos(savedPhotos(item));
    setSaveError('');
    setEditing((v) => !v);
  }

  async function handleSave() {
    setSaveError('');
    if (!form.descriptionEn.trim() || !form.descriptionAr.trim() || !form.date) {
      setSaveError('Both descriptions and a date are required.');
      return;
    }

    const problem = photosError(photos);
    if (problem) {
      setSaveError(problem);
      return;
    }

    const data = formToData(form, photos);
    data.append('id', item.id);

    setSaving(true);
    try {
      const res = await fetch('/api/portfolio/update', { method: 'POST', body: data });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to save changes.');
      }
      releasePreviews(photos, []);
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
          <PhotoOrder photos={photos} onChange={changePhotos} />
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
              Add more photos (optional)
            </label>
            <input
              id={`new-images-${item.id}`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                const added = takeFiles(e.target);
                setPhotos((prev) => [...prev, ...added]);
              }}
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
