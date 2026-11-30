import { useEffect, useRef, useState } from 'react';
import { X, Plus, Minus, RefreshCw, Download, Trash2, Sparkles, Loader2, ImagePlus, Repeat } from 'lucide-react';
import { archiveEnabled, ARCHIVE_HOST, isArchiveWorkUrl, looksLikeShareText, parseArchiveShare, type ArchiveWork } from '../api/archive';
import { isPlaceholderAuthor, canCheckForUpdates, updatesApi, toCompactDataUrl, type Book, type BookCreate, type BookStatus } from '../api/client';
import { useCreateBook, useUpdateBook, useScrapeArchive, useGenerateCover, useFacets, useDeleteBook } from '../api/hooks';
import { CharacterPicker } from './CharacterPicker';
import { TagPicker } from './TagPicker';
import { Link } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEscape } from '../useEscape';
import { StarRating } from './StarRating';
import styles from './BookFormModal.module.css';
import toast from 'react-hot-toast';

interface Props {
  book?: Book | null;
  /** Pre-fill and auto-run the Archive import (e.g. from the Android share sheet). */
  initialArchiveUrl?: string | null;
  /** Characters pre-selected for a new book (e.g. when adding from a character's page). */
  presetCharacterIds?: number[];
  presetAuthor?: string;
  onClose: () => void;
}

const EMPTY: BookCreate = {
  title: '', author: '', source_site: '', source_url: '',
  rating: undefined, description: '', cover_url: '', tags: [],
  is_favourite: false, status: 'read', date_read: '',
  notes: '', page_count: undefined, word_count: undefined, language: '', character_ids: [],
  chapters_read: null, chapters_total: null, times_read: 0,
};

/** Today as yyyy-mm-dd in the phone's own timezone (for the date input). */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function BookFormModal({ book, initialArchiveUrl, presetCharacterIds, presetAuthor, onClose }: Props) {
  const [form, setForm] = useState<BookCreate>(() => ({ ...EMPTY, date_read: today(), author: presetAuthor ?? '', character_ids: presetCharacterIds ?? [] }));
  const [characterHints, setCharacterHints] = useState<string[]>([]);
  const [timesTouched, setTimesTouched] = useState(false);
  const [checking, setChecking] = useState(false);
  const { data: facets } = useFacets();
  const del = useDeleteBook();
  const qc = useQueryClient();

  const checkNow = async () => {
    if (!book) return;
    setChecking(true);
    const r = await updatesApi.checkOne(book.id);
    setChecking(false);
    qc.invalidateQueries({ queryKey: ['books'] });
    if (r.error) toast.error(`Couldn't check: ${r.error}`);
    else if (r.newChapters) toast.success(`✨ ${r.newChapters} new chapter${r.newChapters > 1 ? 's' : ''}!`);
    else toast(r.completed ? 'It\'s complete now 🎉' : 'No new chapters yet');
  };
  useEscape(onClose);
  const [archiveUrl, setArchiveUrl] = useState(initialArchiveUrl ?? '');
  const [showImport, setShowImport] = useState(!!initialArchiveUrl);
  const create = useCreateBook();
  const update = useUpdateBook();
  const scrape = useScrapeArchive();
  const [importMode, setImportMode] = useState<'link' | 'share'>('link');
  const generateCover = useGenerateCover();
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
        word_count: book.word_count ?? undefined,
        language: book.language ?? '',
        character_ids: [...(book.character_ids ?? [])],
        chapters_read: book.chapters_read ?? null,
        chapters_total: book.chapters_total ?? null,
        chapters_published: book.chapters_published ?? null,
        times_read: book.times_read ?? 0,
      });
    } else {
      setForm({ ...EMPTY, date_read: today(), author: presetAuthor ?? '', character_ids: presetCharacterIds ?? [] });
    }
  }, [book]);


  const set = (k: keyof BookCreate, v: unknown) =>
    setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: BookCreate = {
      ...form,
      source_url: form.source_url || undefined,
      source_site: form.source_site.trim() || 'Archive',
      cover_url: form.cover_url || undefined,
      description: form.description || undefined,
      notes: form.notes || undefined,
      language: form.language || undefined,
      // A new book only keeps the (default) date when it's marked Read
      date_read: form.date_read && (book || form.status === 'read') ? new Date(form.date_read).toISOString() : undefined,
    };
    // Let the app count a finished read automatically unless the counter was edited by hand
    if (!timesTouched) delete payload.times_read;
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
      let work: ArchiveWork;
      if (importMode === 'share' || looksLikeShareText(target)) {
        try { work = parseArchiveShare(target); }
        catch (e) { toast.error((e as Error).message); return; }
      } else {
        work = await scrape.mutateAsync(target);
      }
      const { character_names, ...data } = work;
      setCharacterHints(character_names ?? []);
      // Editing an existing book: only fill what's missing, plus length & chapters (which change)
      const isEmpty = (v: unknown) => v == null || v === '';
      const current = form as unknown as Record<string, unknown>;
      const fill = book
        ? Object.fromEntries(Object.entries(data).filter(([k, v]) =>
            !isEmpty(v) && (['word_count', 'chapters_total', 'chapters_published'].includes(k) || isEmpty(current[k]))))
        : data;
      setForm(f => ({
        ...f,
        ...fill,
        tags: [...f.tags, ...(data.tags || [])].filter((v, i, a) => a.indexOf(v) === i) // merge unique tags
      }));
      setArchiveUrl('');
      setShowImport(false);
      toast.success(book ? 'Details updated – save to keep them' : 'Archive details imported!');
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
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {archiveEnabled && (
            <div className={styles.importToggleContainer}>
              {!showImport ? (
                <button type="button" className={styles.importToggleBtn} onClick={() => setShowImport(true)}>
                  {book ? '+ Update from Archive (word count, chapters…)' : '+ Import from Archive'}
                </button>
              ) : (
                <div className={styles.importSection}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <label htmlFor="book-archive-url" style={{ margin: 0 }}>Import from Archive</label>
                    <button type="button" className="btn-ghost" style={{ padding: '0.2rem' }} onClick={() => setShowImport(false)}>
                      <X size={14} />
                    </button>
                  </div>
                  <div className={styles.importModes} role="tablist" aria-label="Import from">
                    {(['link', 'share'] as const).map(m => (
                      <button key={m} type="button" role="tab" aria-selected={importMode === m}
                        className={importMode === m ? styles.importModeActive : ''}
                        onClick={() => { setImportMode(m); setArchiveUrl(''); }}>
                        {m === 'link' ? 'Link' : 'Share text'}
                      </button>
                    ))}
                  </div>
                  {importMode === 'share' ? (
                    <div className={styles.importShare}>
                      <p className={styles.importHint}>
                        On the fic's page, tap <strong>Share</strong> in the toolbar at the top, copy the text in the box, and paste it here.
                      </p>
                      <textarea
                        value={archiveUrl}
                        onChange={e => setArchiveUrl(e.target.value)}
                        placeholder="Paste the share text here…"
                        id="book-archive-url"
                        rows={5}
                        autoFocus
                      />
                      <button type="button" className="btn-primary" onClick={() => handleImportArchive()} disabled={!archiveUrl.trim()}>
                        Fill in details
                      </button>
                      <p className={styles.importHint}>Works even when link import is blocked – nothing is downloaded.</p>
                    </div>
                  ) : (
                  <div className={styles.importRow}>
                    <input
                      value={archiveUrl}
                      onChange={e => setArchiveUrl(e.target.value)}
                      placeholder="Paste a work link…"
                      id="book-archive-url"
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
                  )}
                </div>
              )}
            </div>
          )}

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label htmlFor="book-title">Title *</label>
              <input dir="auto" id="book-title" value={form.title} onChange={e => set('title', e.target.value)} required />
            </div>
            <div className={styles.field}>
              <label htmlFor="book-author">Author</label>
              <input dir="auto" id="book-author" value={form.author} onChange={e => set('author', e.target.value)} placeholder="Unknown" />
              {book && book.author.trim() && !isPlaceholderAuthor(book.author) && (
                <Link to="/authors/$author" params={{ author: book.author.trim() }} className={styles.authorLink} onClick={onClose}>
                  See all fics by {book.author.trim()} →
                </Link>
              )}
            </div>
          </div>

          {/* Characters */}
          <div className={styles.field}>
            <label htmlFor="book-characters">Characters</label>
            <CharacterPicker
              value={form.character_ids ?? []}
              onChange={ids => set('character_ids', ids)}
              suggestions={characterHints}
            />
          </div>

          <div className={styles.grid3}>
            <div className={styles.field}>
              <label htmlFor="book-status">Status</label>
              <select id="book-status"
                value={form.status}
                onChange={e => set('status', e.target.value as BookStatus)}
              >
                <option value="read">Read</option>
                <option value="reading">Reading</option>
                <option value="want_to_read">Want to read</option>
                <option value="incomplete">Incomplete (didn't finish)</option>
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="book-date-read">Date read</label>
              <input id="book-date-read" type="date" value={form.date_read as string} onChange={e => set('date_read', e.target.value)} />
            </div>
            <div className={styles.field}>
              <label htmlFor="book-words">Words</label>
              <input id="book-words"
                type="number" min={1} inputMode="numeric"
                value={form.word_count ?? ''}
                placeholder="e.g. 41810"
                onChange={e => set('word_count', e.target.value ? +e.target.value : undefined)}
              />
            </div>
          </div>

          {form.cover_url && (
            <img src={form.cover_url} alt="" className={styles.coverPreview} onError={e => (e.currentTarget.style.display = 'none')} />
          )}

          {/* Progress & rereads */}
          <div className={styles.progressBox}>
            <div className={styles.field}>
              <label id="book-progress-label">Chapters read</label>
              <div className={styles.stepperRow}>
                <div className={styles.stepper} role="group" aria-labelledby="book-progress-label">
                  <button type="button" aria-label="One chapter less" onClick={() => set('chapters_read', Math.max(0, (form.chapters_read ?? 0) - 1))}><Minus size={16} /></button>
                  <input
                    type="number" min={0} inputMode="numeric" aria-label="Chapters read"
                    value={form.chapters_read ?? ''}
                    placeholder="0"
                    onChange={e => set('chapters_read', e.target.value === '' ? null : Math.max(0, +e.target.value))}
                  />
                  <button type="button" aria-label="One chapter more" onClick={() => set('chapters_read', Math.min(form.chapters_total ?? Infinity, (form.chapters_read ?? 0) + 1))}><Plus size={16} /></button>
                </div>
                <span className={styles.of}>of</span>
                <input
                  className={styles.totalInput}
                  type="number" min={1} inputMode="numeric" aria-label="Total chapters"
                  value={form.chapters_total ?? ''}
                  placeholder="?"
                  onChange={e => set('chapters_total', e.target.value === '' ? null : Math.max(1, +e.target.value))}
                />
              </div>
              <small className={styles.hint}>
                {form.chapters_total == null && form.chapters_published
                  ? `${form.chapters_published} published so far – total unknown (?)`
                  : "Leave the total empty (?) if the fic isn't finished yet."}
              </small>
            </div>

            <div className={styles.field}>
              <label id="book-times-label">Times read</label>
              <div className={styles.stepperRow}>
                <div className={styles.stepper} role="group" aria-labelledby="book-times-label">
                  <button type="button" aria-label="Read one time less" onClick={() => { setTimesTouched(true); set('times_read', Math.max(0, (form.times_read ?? 0) - 1)); }}><Minus size={16} /></button>
                  <output aria-live="polite">{form.times_read ?? 0}</output>
                  <button type="button" aria-label="Read one time more" onClick={() => { setTimesTouched(true); set('times_read', (form.times_read ?? 0) + 1); }}><Plus size={16} /></button>
                </div>
                {book && form.status === 'read' && (
                  <button
                    type="button"
                    className={`btn-ghost ${styles.rereadBtn}`}
                    onClick={() => { set('status', 'reading'); set('chapters_read', 0); toast('Reread started – save to keep it', { icon: '🔁' }); }}
                  >
                    <Repeat size={15} /> Read again
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Rating */}
          <div className={styles.field}>
            <label id="book-rating-label">Rating</label>
            <StarRating value={form.rating ?? null} onChange={v => set('rating', v ?? undefined)} size={30} labelledBy="book-rating-label" />
          </div>

          {/* Tags, tropes & AUs */}
          <div className={styles.field}>
            <label htmlFor="book-tags">Tropes & tags</label>
            <TagPicker value={form.tags} onChange={tags => set('tags', tags)} />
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

          <div className={styles.field}>
            <label htmlFor="book-description">Description</label>
            <textarea dir="auto" id="book-description"
              rows={3}
              value={form.description}
              onChange={e => set('description', e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="book-personal-notes">Personal notes</label>
            <textarea dir="auto" id="book-personal-notes"
              rows={2}
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              placeholder="Your thoughts..."
            />
          </div>

          {/* Less-used fields, tucked away */}
          <details className={styles.more} open={!!book && !book.source_url && archiveEnabled}>
            <summary>More details <span>link, source, cover, pages, language</span></summary>
            <div className={styles.moreBody}>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label htmlFor="book-source-site">Source site</label>
                <input id="book-source-site"
                  value={form.source_site}
                  onChange={e => set('source_site', e.target.value)}
                  placeholder="Archive"
                  list="source-sites"
                />
                <datalist id="source-sites">{(facets?.sources ?? []).map(x => <option key={x.source} value={x.source} />)}</datalist>
              </div>
              <div className={styles.field}>
                <label htmlFor="book-source-url">Source URL</label>
                <input id="book-source-url"
                  value={form.source_url}
                  onChange={e => set('source_url', e.target.value)}
                  placeholder="https://..."
                  type="url"
                />
                {!book && archiveEnabled && isArchiveWorkUrl(form.source_url) && (
                  <button type="button" className={`btn-primary ${styles.checkNow}`} onClick={() => handleImportArchive(form.source_url)} disabled={scrape.isPending}>
                    {scrape.isPending ? <Loader2 size={14} className="spinner" /> : <Download size={14} />} Fetch details from this link
                  </button>
                )}
                {!form.source_url && archiveEnabled && form.title.trim() && (
                  <a
                    className={styles.authorLink}
                    href={`https://${ARCHIVE_HOST}/works/search?work_search[query]=${encodeURIComponent(`${form.title} ${isPlaceholderAuthor(form.author) ? '' : form.author}`.trim())}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    🔍 Find on Archive – then paste the link here
                  </a>
                )}
                {book && canCheckForUpdates(book) && (
                  <button type="button" className={`btn-ghost ${styles.checkNow}`} onClick={checkNow} disabled={checking}>
                    <RefreshCw size={14} className={checking ? 'spinner' : undefined} /> {checking ? 'Checking…' : 'Check for new chapters'}
                  </button>
                )}
              </div>
            </div>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <label htmlFor="book-cover-image">Cover image</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input id="book-cover-image" 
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
                <label htmlFor="book-pages">Pages</label>
                <input id="book-pages"
                  type="number" min={1} inputMode="numeric"
                  value={form.page_count ?? ''}
                  onChange={e => set('page_count', e.target.value ? +e.target.value : undefined)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="book-language">Language</label>
                <input id="book-language" value={form.language} onChange={e => set('language', e.target.value)} placeholder="e.g. English" />
              </div>
            </div>

            </div>
          </details>

          <div className={styles.footer}>
            {book && (
              <button
                type="button"
                className={styles.deleteBtn}
                onClick={() => { if (confirm(`Delete "${book.title}"? This can't be undone.`)) { del.mutate(book.id); onClose(); } }}
              >
                <Trash2 size={16} /> Delete
              </button>
            )}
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
