import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Game, MemberEntry } from '../lib/types';
import { Cover } from './Cover';
import { SubmitForm } from './SubmitForm';

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString('pt-BR');
  } catch {
    return value;
  }
}

export default function AdminApp({
  initialEntries,
  initialAuthed = false,
  initialConfigured = true,
}: {
  initialEntries: MemberEntry[];
  initialAuthed?: boolean;
  initialConfigured?: boolean;
}) {
  const [ready, setReady] = useState(true);
  const [configured, setConfigured] = useState(initialConfigured);
  const [authed, setAuthed] = useState(initialAuthed);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [entries, setEntries] = useState(initialEntries);
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<MemberEntry | null>(null);
  const [editing, setEditing] = useState<MemberEntry | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch('/api/admin/session', { credentials: 'include' });
        const data = (await response.json()) as { ok?: boolean; configured?: boolean };
        setConfigured(data.configured !== false);
        setAuthed(Boolean(data.ok));
        if (data.ok) {
          const refresh = await fetch('/api/entries');
          const payload = (await refresh.json()) as { entries?: MemberEntry[] };
          if (payload.entries) setEntries(payload.entries);
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter(
      (entry) =>
        entry.name.toLowerCase().includes(needle) ||
        entry.games.some((game) => game.name.toLowerCase().includes(needle)),
    );
  }, [entries, query]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setError('');
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      if (response.status === 503) setConfigured(false);
      setError(data.error || 'Não foi possível entrar.');
      return;
    }
    setPassword('');
    setAuthed(true);
    const refresh = await fetch('/api/entries');
    const payload = (await refresh.json()) as { entries?: MemberEntry[] };
    if (payload.entries) setEntries(payload.entries);
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' });
    setAuthed(false);
  }

  async function remove(entry: MemberEntry) {
    if (!window.confirm(`Excluir a lista de ${entry.name}?`)) return;
    setBusyId(entry.id);
    try {
      const response = await fetch(`/api/admin/entries/${entry.id}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete' }),
      });
      let message = 'Não foi possível excluir esta lista.';
      try {
        const data = (await response.json()) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        if (response.status === 403) message = 'A taverna bloqueou o pedido. Recarregue e tente de novo.';
      }
      if (!response.ok) {
        setError(message);
        return;
      }
      setError('');
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      if (detail?.id === entry.id) setDetail(null);
    } finally {
      setBusyId(null);
    }
  }

  if (!ready) {
    return <p className="empty">Abrindo o painel...</p>;
  }

  if (!authed) {
    return (
      <form className="admin-lock" onSubmit={login}>
        <h1 className="section-title">Sala interna</h1>
        <p className="section-lead">Digite a senha da guilda para gerenciar as listas.</p>
        {!configured ? (
          <p className="error">Defina ADMIN_PASSWORD no servidor antes de usar o painel.</p>
        ) : (
          <>
            <label className="field">
              <span>Senha</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <button type="submit" className="primary-btn">
              Entrar
            </button>
          </>
        )}
        <p className="admin-back">
          <a href="/">Voltar ao site</a>
        </p>
      </form>
    );
  }

  return (
    <div className="admin-panel">
      <div className="admin-top">
        <div>
          <h1 className="section-title">Painel da guilda</h1>
          <p className="section-lead">Excluir, editar e ver detalhes das listas.</p>
        </div>
        <div className="admin-actions">
          <a className="ghost-btn" href="/">
            Ver site
          </a>
          <button type="button" className="ghost-btn" onClick={() => void logout()}>
            Sair
          </button>
        </div>
      </div>

      <label className="search-box admin-search">
        <span aria-hidden="true">🔎</span>
        <input
          type="search"
          placeholder="Filtrar por nome ou jogo..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      {error ? <p className="error">{error}</p> : null}

      {visible.length === 0 ? (
        <p className="empty">Nenhuma lista por aqui.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Membro</th>
                <th>Top 5</th>
                <th>Quando</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <div className="admin-member">
                      {entry.photo ? <img src={entry.photo} alt="" /> : <span className="fallback-avatar">{entry.name.slice(0, 1)}</span>}
                      <strong>{entry.name}</strong>
                    </div>
                  </td>
                  <td className="admin-games">{entry.games.map((game) => game.name).join(' · ')}</td>
                  <td className="admin-date">{formatDate(entry.createdAt)}</td>
                  <td className="admin-row-actions">
                    <a className="ghost-btn" href={`/t/${entry.id}`}>
                      Card
                    </a>
                    <button type="button" className="ghost-btn" onClick={() => setDetail(entry)}>
                      Detalhes
                    </button>
                    <button type="button" className="ghost-btn" onClick={() => setEditing(entry)}>
                      Editar
                    </button>
                    <button
                      type="button"
                      className="ghost-btn danger-btn"
                      disabled={busyId === entry.id}
                      onClick={() => void remove(entry)}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail ? (
        <div className="modal-back" onClick={() => setDetail(null)} role="presentation">
          <div className="scroll admin-detail" onClick={(event) => event.stopPropagation()}>
            <h2>{detail.name}</h2>
            <p className="scroll-lead">Registrado em {formatDate(detail.createdAt)}</p>
            <p className="admin-id">id {detail.id}</p>
            {detail.photo ? <img className="admin-detail-photo" src={detail.photo} alt="" /> : null}
            <ol className="admin-detail-games">
              {detail.games.map((game, index) => (
                <li key={`${detail.id}-${game.id}`}>
                  <Cover game={game} className="admin-detail-cover" />
                  <div>
                    <strong>
                      {index + 1}. {game.name}
                    </strong>
                    <span className="platforms">
                      {[
                        game.year,
                        game.platforms.join(' · '),
                        game.genres?.join(' · '),
                        game.source === 'custom' ? 'manual' : game.source,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    {game.description ? <p className="admin-desc">{game.description}</p> : null}
                    <GameIds game={game} />
                  </div>
                </li>
              ))}
            </ol>
            <div className="form-actions">
              <button type="button" className="ghost-btn" onClick={() => setDetail(null)}>
                Fechar
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  setEditing(detail);
                  setDetail(null);
                }}
              >
                Editar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editing ? (
        <SubmitForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={(entry) => {
            setEntries((current) => current.map((item) => (item.id === entry.id ? entry : item)));
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

function GameIds({ game }: { game: Game }) {
  const bits = [
    game.gamebrainId ? `GameBrain ${game.gamebrainId}` : null,
    game.igdbId ? `IGDB ${game.igdbId}` : null,
    game.steamId ? `Steam ${game.steamId}` : null,
    game.rawgId ? `RAWG ${game.rawgId}` : null,
    game.giantbombId ? `Giant Bomb ${game.giantbombId}` : null,
  ].filter(Boolean);
  if (bits.length === 0) return null;
  return <span className="platforms">{bits.join(' · ')}</span>;
}
