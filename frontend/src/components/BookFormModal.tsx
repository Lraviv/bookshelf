import { useEffect, useRef, useState } from 'react';
import { X, Plus, Tag, Sparkles, Loader2, ImagePlus } from 'lucide-react';
import { archiveEnabled } from '../api/archive';
import { toCompactDataUrl, type Book, type BookCreate, type BookStatus } from '../api/client';
import { useCreateBook, useUpdateBook, useScrapeArchive, useGenerateCover, useStats } from '../api/hooks';
import { CharacterPicker } from './CharacterPicker';
import { StarRating } from './StarRating';
import styles from './BookFormModal.module.css';
import toast from 'react-hot-toast';

interface Props {
  book?: Book | null;
  /** Pre-fill and auto-run the Archive import (e.g. from the Android share sheet). */
  initialArchiveUrl?: string | null;
  /** Characters pre-selected for a new book (e.g. when adding from a character's page). */
  presetCharacterIds?: number[];
  onClose: () => void;
}

const EMPTY: BookCreate = {
  title: '', author: '', source_site: '', source_url: '',
  rating: undefined, description: '', cover_url: '', tags: [],
  is_favourite: false, status: 'read', date_read: '',
  notes: '', page_count: undefined, language: '', character_ids: [],
};

export function BookFormModal({ book, initialArchiveUrl, presetCharacterIds, onClose }: Props) {
  const [form, setForm] = useState<BookCreate>(() => ({ ...EMPTY, character_ids: presetCharacterIds ?? [] }));
  const [tagInput, setTagInput] = useState('');
  const [characterHints, setCharacterHints] = useState<string[]>([]);
  const [archiveUrl, setArchiveUrl] = useState(initialArchiveUrl ?? '');
  const [showImport, setShowImport] = useState(!!initialArchiveUrl);
  const create = useCreateBook();
  const update = useUpdateBook();
  const scrape = useScrapeArchive();
  const generateCover = useGenerateCover();
  const { data: stats } = useStats();
  const coverFileRef = useRef<HTMLInputElement>(null);
  const autoImported = useRef(false);

  const handleCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      set('cover_url', await toCompactDataUrl(f));
    } catch {
      toast.error('Could not read that image');
    }
  };

  useEffect(() => {
    if (book) {
      setForm({
        title: book.title,
        author: book.author,
        source_site: book.source_site,
        source_url: book.source_url ?? '',
        rating: book.rating ?? undefined,
        description: book.description ?? '',
        cover_url: book.cover_url ?? '',
        tags: [...book.tags],
        is_favourite: book.is_favourite,
        status: book.status,
        date_read: book.date_read ? book.date_read.slice(0, 10) : '',
        notes: book.notes ?? '',
        page_count: book.page_count ?? undefined,
        language: book.language ?? '',
        character_ids: [...(book.character_ids ?? [])],
      });
    } else {
      setForm({ ...EMPTY, character_ids: presetCharacterIds ?? [] });
    }
  }, [book]);


  const set = (k: keyof BookCreate, v: unknown) =>
    setForm(f => ({ ...f, [k]: v }));

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !form.tags.includes(t)) set('tags', [...form.tags, t]);
    setTagInput('');
  };

  const removeTag = (t: string) =>
    set('tags', form.tags.filter(x => x !== t));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: BookCreate = {
      ...form,
      source_url: form.source_url || undefined,
      cover_url: form.cover_url || undefined,
      description: form.description || undefined,
      notes: form.notes || undefined,
      language: form.language || undefined,
      date_read: form.date_read ? new Date(form.date_read).toISOString() : undefined,
    };
    if (book) {
      await update.mutateAsync({ id: book.id, data: payload });
    } else {
      await create.mutateAsync(payload);
    }
    onClose();
  };

  const isPending = create.isPending || update.isPending || scrape.isPending;

  const handleImportArchive = async (urlArg?: string) => {
    const target = (urlArg ?? archiveUrl).trim();
    if (!target) return;
    try {
      const { character_names, ...data } = await scrape.mutateAsync(target);
      setCharacterHints(character_names ?? []);
      setForm(f => ({
        ...f,
        ...data,
        tags: [...f.tags, ...(data.tags || [])].filter((v, i, a) => a.indexOf(v) === i) // merge unique tags
      }));
      setArchiveUrl('');
      setShowImport(false);
      toast.success('Archive details imported!');
    } catch (e) {
      // Error handled by hook
    }
  };

  useEffect(() => {
    if (!book && archiveEnabled && initialArchiveUrl && !autoImported.current) {
      autoImported.current = true;
      void handleImportArchive(initialArchiveUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialArchiveUrl, book]);

  const handleGenerateAiCover = async () => {
    let baseSubject = form.description ? form.description.substring(0, 300) : form.title;
    if (!baseSubject) baseSubject = 'beautiful book';
    
    if (form.tags.length > 0) {
      baseSubject += ` Tags: ${form.tags.join(', ')}`;
    }
    
    const cleanSubject = baseSubject.replace(/[^a-zA-Z0-9\s,.-]/g, ' ').trim();
    const prompt = `Beautiful aesthetic book cover illustration about: ${cleanSubject}. High quality, vivid colors, highly detailed, centered layout, no text.`;
    
    const toastId = toast.loading('Generating AI cover…');
    try {
      const data = await generateCover.mutateAsync(prompt);
      set('cover_url', data.cover_url);
      toast.success('Cover ready – save to keep it', { id: toastId });
    } catch (e) {
      toast.error((e as Error).message || 'Failed to generate AI cover', { id: toastId });
    }
  };

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2>{book ? 'Edit Book' : 'Add Book'}</h2>
          <button className={styles.closeBtn} onClick={onClose}><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {!book && archiveEnabled && (
            <div className={styles.importToggleContainer}>
              {!showImport ? (
                <button type="button" className={styles.importToggleBtn} onClick={() => setShowImport(true)}>
                  + Import from Archive
                </button>
              ) : (
                <div className={styles.importSection}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <label style={{ margin: 0 }}>Import from Archive</label>
                    <button type="button" className="btn-ghost" style={{ padding: '0.2rem' }} onClick={() => setShowImport(false)}>
                      <X size={14} />
                    </button>
                  </div>
                  <div className={styles.importRow}>
                    <input
                      value={archiveUrl}
                      onChange={e => setArchiveUrl(e.target.value)}
                      placeholder="Paste a work link…"
                      type="url"
                      autoFocus
                    />
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => handleImportArchive()}
                      disabled={scrape.isPending || !archiveUrl.trim()}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                      {scrape.isPending ? <><Loader2 size={16} className="spinner" /> Fetching…</> : 'Import'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label>Title *</label>
              <input value={form.title} onChange={e => set('title', e.target.value)} required />
            </div>
            <div className={styles.field}>
              <label>Author *</label>
              <input value={form.author} onChange={e => set('author', e.target.value)} required />
            </div>
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label>Source site *</label>
              <input
                value={form.source_site}
                onChange={e => set('source_site', e.target.value)}
                placeholder="e.g. Goodreads, Project Gutenberg"
                required
              />
            </div>
            <div className={styles.field}>
              <label>Source URL</label>
              <input
                value={form.source_url}
                onChange={e => set('source_url', e.target.value)}
                placeholder="https://..."
                type="url"
              />
            </div>
          </div>

          <div className={styles.grid3}>
            <div className={styles.field}>
              <label>Status</label>
              <select
                value={form.status}
                onChange={e => set('status', e.target.value as BookStatus)}
              >
                <option value="read">Read</option>
                <option value="reading">Reading</option>
                <option value="want_to_read">Want to read</option>
              </select>
            </div>
            <div className={styles.field}>
              <label>Date read</label>
              <input type="date" value={form.date_read as string} onChange={e => set('date_read', e.target.value)} />
            </div>
            <div className={styles.field}>
              <label>Pages</label>
              <input
                type="number" min={1}
                value={form.page_count ?? ''}
                onChange={e => set('page_count', e.target.value ? +e.target.value : undefined)}
              />
            </div>
          </div>

          {form.cover_url && (
            <img src={form.cover_url} alt="" className={styles.coverPreview} onError={e => (e.currentTarget.style.display = 'none')} />
          )}

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label>Cover image</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input 
                  style={{ flex: 1, minWidth: 0 }} 
                  value={form.cover_url?.startsWith('data:') ? '(saved image)' : form.cover_url}
                  onChange={e => set('cover_url', e.target.value)}
                  onFocus={e => { if (form.cover_url?.startsWith('data:')) e.target.select(); }}
                  placeholder="https://..."
                />
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => coverFileRef.current?.click()}
                  title="Pick a cover from your photos"
                  style={{ padding: '0 0.6rem', border: '1px solid var(--border-2)', background: 'var(--bg-3)' }}
                >
                  <ImagePlus size={16} />
                </button>
                <input ref={coverFileRef} type="file" accept="image/*" hidden onChange={handleCoverFile} />
                <button 
                  type="button" 
                  className="btn-ghost" 
                  onClick={handleGenerateAiCover} 
                  disabled={generateCover.isPending}
                  title="Generate an AI cover based on the book's title, description, and tags" 
                  style={{ padding: '0 0.6rem', border: '1px solid var(--border-2)', background: 'var(--bg-3)' }}
                >
                  {generateCover.isPending ? <Loader2 size={16} className="spinner" /> : <Sparkles size={16} color="var(--accent)" />}
                </button>
              </div>
            </div>
            <div className={styles.field}>
              <label>Language</label>
              <input value={form.language} onChange={e => set('language', e.target.value)} placeholder="e.g. English" />
            </div>
          </div>

          <div className={styles.field}>
            <label>Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={e => set('description', e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label>Personal notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              placeholder="Your thoughts..."
            />
          </div>

          {/* Rating */}
          <div className={styles.field}>
            <label>Rating</label>
            <StarRating value={form.rating ?? null} onChange={v => set('rating', v ?? undefined)} size={22} />
          </div>

          {/* Characters */}
          <div className={styles.field}>
            <label>Characters</label>
            <CharacterPicker
              value={form.character_ids ?? []}
              onChange={ids => set('character_ids', ids)}
              suggestions={characterHints}
            />
          </div>

          {/* Tags */}
          <div className={styles.field}>
            <label>Tags</label>
            <div className={styles.tagRow}>
              <input
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                placeholder="Press Enter to add..."
              />
              <button type="button" onClick={addTag} className="btn-ghost" style={{ padding: '.5rem .7rem' }}>
                <Plus size={15} />
              </button>
            </div>
            
            {/* Tag suggestions */}
            {tagInput.trim() && stats?.top_tags && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.4rem' }}>
                {stats.top_tags
                  .map(t => t.tag)
                  .filter(t => t.toLowerCase().includes(tagInput.trim().toLowerCase()) && !form.tags.includes(t))
                  .slice(0, 5)
                  .map(t => (
                    <button 
                      key={t} 
                      type="button" 
                      onClick={() => { set('tags', [...form.tags, t]); setTagInput(''); }}
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', color: 'var(--text-2)' }}
                    >
                      + {t}
                    </button>
                  ))}
              </div>
            )}

            {form.tags.length > 0 && (
              <div className={styles.tagList}>
                {form.tags.map(t => (
                  <span key={t} className={styles.tagChip}>
                    <Tag size={11} /> {t}
                    <button type="button" onClick={() => removeTag(t)}><X size={11} /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Favourite */}
          <label className={styles.checkLabel}>
            <input
              type="checkbox"
              checked={form.is_favourite}
              onChange={e => set('is_favourite', e.target.checked)}
            />
            Mark as favourite
          </label>

          <div className={styles.footer}>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isPending}>
              {isPending ? 'Saving…' : book ? 'Save changes' : 'Add book'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
