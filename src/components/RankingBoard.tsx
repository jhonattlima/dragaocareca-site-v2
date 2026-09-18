import type { RankedGame } from '../lib/types';
import { gameKey } from '../lib/platforms';
import { CoverWithFallback } from './Cover';

export function RankingBoard({
  ranking,
  selected,
  onSelect,
}: {
  ranking: RankedGame[];
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  const maxMentions = ranking[0]?.mentions ?? 1;

  return (
    <section className="ranking" id="hall">
      <h2 className="section-title">Hall da Fama</h2>
      <p className="empty">
        Os jogos que mais atravessaram as listas da guilda. Clique para ver quem os escolheu.
      </p>
      {ranking.length === 0 ? (
        <p className="empty">Ainda não há votos o bastante para um ranking.</p>
      ) : (
        <div className="ranking-list">
          {ranking.slice(0, 12).map((item, index) => {
            const key = gameKey(item.game.name);
            const active = selected === key;
            return (
              <button
                key={key}
                type="button"
                className={`rank-row${active ? ' active' : ''}`}
                onClick={() => onSelect(active ? null : key)}
              >
                <span className="rank-index">{index + 1}</span>
                <CoverWithFallback game={item.game} />
                <div className="rank-meta">
                  <strong>{item.game.name}</strong>
                  <span className="platforms">
                    {item.mentions} {item.mentions === 1 ? 'lista' : 'listas'} · {item.score} pts
                    {item.game.platforms.length ? ` · ${item.game.platforms.join(' · ')}` : ''}
                  </span>
                  <div className="bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(12, (item.mentions / maxMentions) * 100)}%` }} />
                  </div>
                </div>
                <div className="voters">
                  {item.voters.slice(0, 5).map((voter) =>
                    voter.photo ? (
                      <img key={voter.id} src={voter.photo} alt={voter.name} title={`${voter.name} (#${voter.position})`} />
                    ) : (
                      <span key={voter.id} className="fallback-avatar" title={`${voter.name} (#${voter.position})`}>
                        {voter.name.slice(0, 1)}
                      </span>
                    ),
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
