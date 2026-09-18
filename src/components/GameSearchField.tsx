import { useEffect, useMemo, useRef, useState } from 'react';
import type { Game } from '../lib/types';
import { CoverWithFallback } from './Cover';

export function GameSearchField({
  slot,
  value,
  taken,
  onSelect,
  onClear,
}: {
  slot: number;
  value: Game | null;
  taken: string[];
  onSelect: (game: Game) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Game[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (value || q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/games?q=${encodeURIComponent(q)}`);
        const data = (await response.json()) as { results?: Game[] };
        setResults(data.results ?? []);
        setActive(0);
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [query, value]);

  const available = useMemo(
    () => results.filter((game) => !taken.includes(game.name.toLowerCase())),
    [results, taken],
  );

  if (value) {
    return (
      <div className="slot">
        <div className="slot-label">#{slot}</div>
        <div className="picked">
          <CoverWithFallback game={value} className="mini-cover" />
          <div>
            <strong>{value.name}</strong>
            <span className="platforms">
              {[value.year, value.platforms.join(' · ')].filter(Boolean).join(' · ')}
            </span>
          </div>
          <button type="button" className="ghost-btn" onClick={onClear}>
            Trocar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="slot" ref={boxRef}>
      <label className="slot-label" htmlFor={`game-${slot}`}>
        #{slot} — busque um jogo
      </label>
      <input
        id={`game-${slot}`}
        type="text"
        value={query}
        placeholder="Elden Ring, Zelda, PES..."
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
        onFocus={() => available.length && setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((index) => Math.min(index + 1, available.length - 1));
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => Math.max(index - 1, 0));
          }
          if (event.key === 'Enter' && available[active]) {
            event.preventDefault();
            onSelect(available[active]);
            setQuery('');
            setOpen(false);
          }
        }}
      />
      {loading ? <div className="hint">Consultando o grimório...</div> : null}
      {open && available.length > 0 ? (
        <ul className="results" role="listbox">
          {available.map((game, index) => (
            <li key={game.id}>
              <button
                type="button"
                className={index === active ? 'active' : ''}
                onMouseEnter={() => setActive(index)}
                onClick={() => {
                  onSelect(game);
                  setQuery('');
                  setOpen(false);
                }}
              >
                <CoverWithFallback game={game} className="mini-cover" />
                <span>
                  <strong>{game.name}</strong>
                  <span className="platforms">
                    {[game.year, game.platforms.join(' · ')].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
