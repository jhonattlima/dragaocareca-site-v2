import { useMemo, useState } from 'react';
import type { MemberEntry } from '../lib/types';
import { filterEntries } from '../lib/filters';
import { rankGames } from '../lib/ranking';
import { MemberCard } from './MemberCard';
import { RankingBoard } from './RankingBoard';
import { SubmitForm } from './SubmitForm';

export default function GuildApp({ initialEntries, canSubmit = false }: { initialEntries: MemberEntry[]; canSubmit?: boolean }) {
  const [entries] = useState(initialEntries);
  const [query, setQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const visible = useMemo(
    () => filterEntries(entries, query, 'all', selectedGame),
    [entries, query, selectedGame],
  );
  const ranking = useMemo(() => rankGames(entries), [entries]);

  return (
    <div className="sheet">
      <h1 className="section-title">Top 5 melhores jogos de todos os tempos</h1>
      <p className="section-lead">Segundo os membros da Guilda do Dragão Careca</p>
      <div className="toolbar">
        <label className="search-box">
          <span aria-hidden="true">🔎</span>
          <input
            type="search"
            aria-label="Buscar listas por jogo ou nome do membro"
            placeholder="Buscar por jogo ou nome..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {canSubmit ? (
          <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
            Registrar meu Top 5
          </button>
        ) : <a className="ghost-btn" href="/login?next=/membros/top5">Entrar para registrar meu Top 5</a>}
        {selectedGame ? (
          <button type="button" className="filter-chip" onClick={() => setSelectedGame(null)}>
            Limpar jogo do ranking
          </button>
        ) : null}
      </div>

      {entries.length === 0 ? (
        <p className="empty">Ainda não há listas. Seja o primeiro a registrar seu Top 5.</p>
      ) : visible.length === 0 ? (
        <p className="empty">Nenhum pergaminho encontrado com esses filtros.</p>
      ) : (
        <div className="cards">
          {visible.map((entry) => (
            <MemberCard key={entry.id} entry={entry} query={query} />
          ))}
        </div>
      )}

      <RankingBoard ranking={ranking} selected={selectedGame} onSelect={setSelectedGame} />

      {open ? (
        <SubmitForm
          onClose={() => {
            setOpen(false);
          }}
          onCreated={(entry) => {
            window.location.assign(`/t/${entry.id}`);
          }}
        />
      ) : null}
    </div>
  );
}
