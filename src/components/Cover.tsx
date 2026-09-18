import { coverSrc } from '../lib/share';
import type { Game } from '../lib/types';

export function Cover({
  game,
  className,
  proxy,
}: {
  game: Pick<Game, 'name' | 'image'>;
  className?: string;
  proxy?: boolean;
}) {
  const letter = game.name.replace(/^the\s+/i, '').slice(0, 1);
  const image = proxy ? coverSrc(game.image) : (game.image ?? null);

  return (
    <span className={`cover-wrap ${className ?? ''}`}>
      <span className="cover-fallback" aria-hidden="true">
        {letter}
      </span>
      {image ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          crossOrigin={proxy ? 'anonymous' : undefined}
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
