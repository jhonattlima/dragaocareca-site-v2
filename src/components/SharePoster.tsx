import { useRef } from 'react';
import { useGuildMember } from '../lib/guild-member';
import { coverSrc } from '../lib/share';
import type { MemberEntry } from '../lib/types';
import { Cover } from './Cover';
import { ShareButton } from './ShareButton';

export function SharePoster({ entry }: { entry: MemberEntry }) {
  const artRef = useRef<HTMLElement>(null);
  const member = useGuildMember();
  const photo = coverSrc(entry.photo) ?? entry.photo;

  return (
    <div className="share-poster">
      <article className="share-poster-art" ref={artRef}>
        <div className="share-crest">
          <span className="share-crest-icon" aria-hidden="true">
            <img src="/dragao-careca.jpg" alt="" />
          </span>
          <p className="share-kicker">Guilda do Dragão Careca</p>
        </div>
        <div className="share-hero">
          <p className="share-label">O pergaminho de</p>
          <div className="share-member">
            {photo ? (
              <img className="share-avatar" src={photo} alt="" crossOrigin={photo.startsWith('/') ? 'anonymous' : undefined} />
            ) : (
              <span className="share-avatar fallback-avatar" aria-hidden="true">
                {entry.name.slice(0, 1)}
              </span>
            )}
            <h1 className="share-name">{entry.name}</h1>
          </div>
          <p className="share-heading">Top 5 jogos de todos os tempos</p>
        </div>
        <ol className="share-list">
          {entry.games.map((game, index) => (
            <li key={`${entry.id}-${game.id}`} className={index === 0 ? 'is-first' : undefined}>
              <span className="share-rank">{index + 1}</span>
              <Cover game={game} className="share-cover" proxy />
              <div>
                <strong>{game.name}</strong>
                <span className="platforms">
                  {[
                    game.year,
                    game.platforms.filter((platform) => platform !== 'Outros').join(' · ') || game.platforms.join(' · '),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            </li>
          ))}
        </ol>
        <p className="share-seal">Selado na taverna</p>
      </article>
      <div className="share-actions">
        {member ? <ShareButton entry={entry} artRef={artRef} /> : null}
        <a className="ghost-btn" href="/">
          Ver a guilda
        </a>
      </div>
    </div>
  );
}
