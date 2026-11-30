import { useMemo, useRef, useState } from 'react';
import { X, Camera, Trash2, Link2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { MEDIA_TYPES, toSquareDataUrl, photoFromUrl, type Character, type MediaType } from '../api/client';
import { useCharacters, useCreateCharacter, useUpdateCharacter, useDeleteCharacter } from '../api/hooks';
import { CharacterAvatar } from './CharacterAvatar';
import { useEscape } from '../useEscape';
import modal from './BookFormModal.module.css';
import styles from './Characters.module.css';

interface Props {
  character?: Character | null;
  onClose: () => void;
  onDeleted?: () => void;
}

export function CharacterFormModal({ character, onClose, onDeleted }: Props) {
  const { data: all = [] } = useCharacters();
  const create = useCreateCharacter();
  const update = useUpdateCharacter();
  const del = useDeleteCharacter();
  const fileRef = useRef<HTMLInputElement>(null);
  useEscape(onClose);

  const [name, setName] = useState(character?.name ?? '');
  const [photo, setPhoto] = useState<string | null>(character?.photo ?? null);
  const [fandom, setFandom] = useState(character?.fandom ?? '');
  const [mediaType, setMediaType] = useState<MediaType | null>(character?.media_type ?? null);
  const [notes, setNotes] = useState(character?.notes ?? '');
  const [playedBy, setPlayedBy] = useState(character?.played_by ?? '');
  const [aliases, setAliases] = useState((character?.aliases ?? []).join(', '));
  const [showUrl, setShowUrl] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [loadingUrl, setLoadingUrl] = useState(false);

  const applyPhotoUrl = async () => {
    if (!photoUrl.trim()) return;
    setLoadingUrl(true);
    try {
      const { photo: p, saved } = await photoFromUrl(photoUrl);
      setPhoto(p);
      setShowUrl(false);
      setPhotoUrl('');
      if (!saved) toast('Saved as a link – that site doesn\'t allow downloading, so the photo needs internet the first time it loads.', { icon: 'ℹ️', duration: 5000 });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoadingUrl(false);
    }
  };

  const fandoms = useMemo(
    () => [...new Set(all.map(c => c.fandom).filter((f): f is string => !!f))].sort(),
    [all],
  );

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { setPhoto(await toSquareDataUrl(f)); } catch { toast.error('Could not read that image'); }
  };

  // Picking a fandom you used before fills in its media type.
  const onFandomChange = (v: string) => {
    setFandom(v);
    if (!mediaType) {
      const t = all.find(c => c.fandom?.toLowerCase() === v.trim().toLowerCase() && c.media_type)?.media_type;
      if (t) setMediaType(t);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name is required');
    const data = { name, photo, fandom, media_type: mediaType, notes, played_by: playedBy, aliases: aliases.split(',') };
    if (character) await update.mutateAsync({ id: character.id, data });
    else await create.mutateAsync(data);
    toast.success(character ? 'Character updated' : 'Character added');
    onClose();
  };

  return (
    <div className={modal.overlay} onClick={onClose}>
      <div className={modal.modal} onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className={modal.header}>
          <h2>{character ? 'Edit character' : 'New character'}</h2>
          <button className={modal.closeBtn} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <form onSubmit={submit} className={modal.form}>
          <div className={styles.photoPicker}>
            <button type="button" className={styles.photoBtn} onClick={() => fileRef.current?.click()} aria-label="Choose photo">
              <CharacterAvatar name={name || '?'} photo={photo} size={112} />
              <span className={styles.photoBadge}><Camera size={16} /></span>
            </button>
            <div className={styles.photoActions}>
              <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}><Camera size={15} /> From photos</button>
              <button type="button" className="btn-ghost" onClick={() => setShowUrl(v => !v)} aria-expanded={showUrl}><Link2 size={15} /> From link</button>
              {photo && <button type="button" className="btn-ghost" onClick={() => setPhoto(null)}>Remove</button>}
            </div>
            {showUrl && (
              <div className={styles.urlRow}>
                <input
                  type="url"
                  inputMode="url"
                  value={photoUrl}
                  onChange={e => setPhotoUrl(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void applyPhotoUrl(); } }}
                  placeholder="https://…/photo.jpg"
                  aria-label="Image link"
                  autoFocus
                />
                <button type="button" className="btn-primary" onClick={applyPhotoUrl} disabled={loadingUrl || !photoUrl.trim()}>
                  {loadingUrl ? <Loader2 size={16} className="spinner" /> : 'Use'}
                </button>
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
          </div>

          <div className={modal.field}>
            <label htmlFor="char-name">Name *</label>
            <input id="char-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Hermione Granger" autoFocus={!character} />
          </div>

          <div className={modal.field}>
            <label htmlFor="char-from">From</label>
            <input id="char-from" value={fandom} onChange={e => onFandomChange(e.target.value)} placeholder="Show, book, movie…" list="fandom-options" />
            <datalist id="fandom-options">{fandoms.map(f => <option key={f} value={f} />)}</datalist>
          </div>

          <div className={modal.field}>
            <label id="char-type-label">Type</label>
            <div className={styles.typeChips} role="group" aria-labelledby="char-type-label">
              {MEDIA_TYPES.map(t => (
                <button
                  type="button"
                  key={t.value}
                  className={`${styles.typeChip} ${mediaType === t.value ? styles.typeChipActive : ''}`}
                  onClick={() => setMediaType(mediaType === t.value ? null : t.value)}
                  aria-pressed={mediaType === t.value}
                >
                  {t.emoji} {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className={modal.field}>
            <label htmlFor="char-played-by">Played by</label>
            <input id="char-played-by" value={playedBy} onChange={e => setPlayedBy(e.target.value)} placeholder="Actor (for TV & movies)" />
          </div>

          <div className={modal.field}>
            <label htmlFor="char-aliases">Nicknames</label>
            <input id="char-aliases" dir="auto" value={aliases} onChange={e => setAliases(e.target.value)} placeholder="e.g. Fatin J., Fat – comma separated" />
            <small style={{ color: 'var(--text-3)', fontSize: 12 }}>Also used to recognise them in imported fics.</small>
          </div>

          <div className={modal.field}>
            <label htmlFor="char-notes">Notes</label>
            <textarea id="char-notes" value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Played by…, favourite moments, ships…" />
          </div>

          <div className={modal.footer}>
            {character && (
              <button
                type="button"
                className="btn-danger"
                style={{ marginRight: 'auto', display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}
                onClick={async () => {
                  if (!confirm(`Delete ${character.name}? They'll be removed from ${character.book_count} book(s).`)) return;
                  await del.mutateAsync(character.id);
                  onClose();
                  onDeleted?.();
                }}
              >
                <Trash2 size={15} /> Delete
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={create.isPending || update.isPending}>
              {character ? 'Save' : 'Add character'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
