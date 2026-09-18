import { useEffect, useMemo, useState } from 'react';
import type { MemberEntry } from '../lib/types';
import { filterEntries } from '../lib/filters';
import { rankGames } from '../lib/ranking';
import { MemberCard } from './MemberCard';
import { RankingBoard } from './RankingBoard';
import { SubmitForm } from './SubmitForm';

export default function GuildApp({ initialEntries }: { initialEntries: MemberEntry[] }) {
  const [entries, setEntries] = useState(initialEntries);
  const [query, setQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      if (window.location.hash === '#juntar-se') setOpen(true);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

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
            placeholder="Buscar por jogo ou nome..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
          Registrar meu Top 5
        </button>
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
            if (window.location.hash === '#juntar-se') {
              history.replaceState(null, '', window.location.pathname);
            }
          }}
          onCreated={(entry) => {
            setEntries((current) => [entry, ...current]);
            setOpen(false);
            if (window.location.hash === '#juntar-se') {
              history.replaceState(null, '', window.location.pathname);
            }
            window.setTimeout(() => {
              document.getElementById(`member-${entry.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 50);
          }}
        />
      ) : null}
    </div>
  );
}
