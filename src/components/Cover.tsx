import type { Game } from '../lib/types';

export function Cover({
  game,
  className,
}: {
  game: Pick<Game, 'name' | 'image'>;
  className?: string;
}) {
  const letter = game.name.replace(/^the\s+/i, '').slice(0, 1);

  return (
    <span className={`cover-wrap ${className ?? ''}`}>
      <span className="cover-fallback" aria-hidden="true">
        {letter}
      </span>
      {game.image ? (
        <img
          src={game.image}
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
    </span>
  );
}

export function CoverWithFallback(props: {
  game: Pick<Game, 'name' | 'image'>;
  className?: string;
}) {
  return <Cover {...props} />;
}
