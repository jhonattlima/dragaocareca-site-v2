import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Game, MemberEntry } from '../lib/types';
import { GameSearchField } from './GameSearchField';

async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function SubmitForm({
  onClose,
  onCreated,
  onSaved,
  initial,
}: {
  onClose: () => void;
  onCreated?: (entry: MemberEntry) => void;
  onSaved?: (entry: MemberEntry) => void;
  initial?: MemberEntry;
}) {
  const editing = Boolean(initial);
  const [name, setName] = useState(initial?.name ?? '');
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [games, setGames] = useState<Array<Game | null>>(
    initial?.games?.length === 5 ? [...initial.games] : [null, null, null, null, null],
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const taken = useMemo(
    () => games.filter(Boolean).map((game) => game!.name.toLowerCase()),
    [games],
  );

  async function onPhoto(file?: File) {
    if (!file) {
      setPhoto(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      setError('Escolha uma imagem.');
      return;
    }
    try {
      setPhoto(await compressImage(file));
      setError('');
    } catch {
      setError('Não deu para ler essa foto.');
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (games.some((game) => !game)) {
      setError('Escolha exatamente 5 jogos.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const response = await fetch(editing ? `/api/admin/entries/${initial!.id}` : '/api/entries', {
        method: editing ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, photo, games }),
      });
      const data = (await response.json()) as { entry?: MemberEntry; error?: string };
      if (!response.ok || !data.entry) {
        setError(data.error || 'A taverna recusou o pergaminho.');
        return;
      }
      if (editing) onSaved?.(data.entry);
      else onCreated?.(data.entry);
    } catch {
      setError('Falha ao enviar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-back" onClick={onClose} role="presentation">
      <form
        className="scroll"
        onClick={(event) => event.stopPropagation()}
        onSubmit={submit}
        aria-labelledby="scroll-title"
      >
        <h2 id="scroll-title">{editing ? 'Editar lista' : 'Junte-se à guilda'}</h2>
        <p className="scroll-lead">{editing ? 'Ajuste o nome, o retrato ou os cinco jogos.' : 'Cinco jogos. Um nome. Uma jornada.'}</p>

        <label className="field">
          <span>Nome do aventureiro</span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={42}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Como a taverna deve te chamar?"
          />
        </label>

        <div className="field">
          <span>Retrato (opcional)</span>
          <div className="photo-row">
            {photo ? <img className="photo-preview" src={photo} alt="" /> : <div className="photo-preview" />}
            <label className="ghost-btn">
              {photo ? 'Trocar foto' : 'Escolher foto'}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => void onPhoto(event.target.files?.[0])}
              />
            </label>
            {photo ? (
              <button type="button" className="filter-chip" onClick={() => setPhoto(null)}>
                Remover
              </button>
            ) : null}
          </div>
        </div>

        <div className="slots">
          {games.map((game, index) => (
            <GameSearchField
              key={index}
              slot={index + 1}
              value={game}
              taken={taken}
              onSelect={(selected) => {
                const next = [...games];
                next[index] = selected;
                setGames(next);
              }}
              onClear={() => {
                const next = [...games];
                next[index] = null;
                setGames(next);
              }}
            />
          ))}
        </div>

        {error ? <p className="error">{error}</p> : null}

        <div className="form-actions">
          <button type="button" className="ghost-btn" onClick={onClose}>
            Fechar
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Publicar Top 5'}
          </button>
        </div>
      </form>
    </div>
  );
}
