import { useMemo, useRef, useState } from 'react';
import { X, Camera, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { MEDIA_TYPES, toSquareDataUrl, type Character, type MediaType } from '../api/client';
import { useCharacters, useCreateCharacter, useUpdateCharacter, useDeleteCharacter } from '../api/hooks';
import { CharacterAvatar } from './CharacterAvatar';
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

  const [name, setName] = useState(character?.name ?? '');
  const [photo, setPhoto] = useState<string | null>(character?.photo ?? null);
  const [fandom, setFandom] = useState(character?.fandom ?? '');
  const [mediaType, setMediaType] = useState<MediaType | null>(character?.media_type ?? null);
  const [notes, setNotes] = useState(character?.notes ?? '');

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
    const data = { name, photo, fandom, media_type: mediaType, notes };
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
            {photo && <button type="button" className="btn-ghost" style={{ fontSize: '.8rem' }} onClick={() => setPhoto(null)}>Remove photo</button>}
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
