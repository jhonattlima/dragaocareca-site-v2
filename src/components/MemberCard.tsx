import type { MemberEntry } from '../lib/types';
import { sharePath } from '../lib/share';
import { CoverWithFallback } from './Cover';

export function MemberCard({
  entry,
  query,
}: {
  entry: MemberEntry;
  query: string;
}) {
  const needle = query.trim().toLowerCase();
  const top = entry.games[0];

  return (
    <article className="member-card" id={`member-${entry.id}`}>
      <div className="cover-stage">
        {top ? <CoverWithFallback game={top} /> : null}
        <div className="ribbon">TOP 5</div>
        {entry.photo ? (
          <img className="avatar" src={entry.photo} alt="" />
        ) : (
          <div className="avatar fallback-avatar" aria-hidden="true">
            {entry.name.slice(0, 1)}
          </div>
        )}
      </div>
      <h3 className="member-name">{entry.name}</h3>
      <ol className="game-list">
        {entry.games.map((game, index) => {
          const hit = needle.length > 0 && game.name.toLowerCase().includes(needle);
          return (
            <li key={`${entry.id}-${game.id}`} style={hit ? { background: '#efe0bf', borderRadius: 4, padding: '2px 4px' } : undefined}>
              <span className="pos">{index + 1}</span>
              <CoverWithFallback game={game} className="mini-cover" />
              <div>
                {game.name}
                <span className="platforms">{game.platforms.join(' · ')}</span>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="member-actions">
        <a className="ghost-btn" href={sharePath(entry.id)}>
          Ver card
        </a>
      </div>
    </article>
  );
}
