import { useEffect, useMemo, useRef } from 'react';
import { SKIP_SECONDS, youtubeId, type ScreenAction, type Screening } from '../../taverna/shared/cinema.ts';
import type { Thing } from '../../taverna/shared/map.ts';

// A screening as the page heard it: `offset` was where the film stood at `heard` (this page's clock).
export type Heard = Screening & { heard: number };

const thumbnail = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const at = (show: Heard) => show.offset + (show.playing ? (Date.now() - show.heard) / 1000 : 0);

// The picture sits behind the transparent projection opening and the game's avatars; the box follows the camera.
// Playing, it is YouTube's player started at the point the room is at; paused, the video's cover.
export function CinemaPicture({ show }: { show: Heard }) {
  // The player loads once per change of the screening, not on every move of the camera.
  const src = useMemo(() => {
    const start = Math.floor(at(show));
    return `https://www.youtube-nocookie.com/embed/${show.videoId}?autoplay=1&start=${start}&rel=0&playsinline=1&modestbranding=1`;
  }, [show]);
  return show.playing ? (
    <iframe key={src} src={src} title="Cinema da sede" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
  ) : (
    <div className="is-paused" style={{ backgroundImage: `url(${thumbnail(show.videoId)})` }}><span>Pausado</span></div>
  );
}

type Props = { screen: Thing; show: Heard | null; onLink(video: string): void; onAction(action: ScreenAction): void; onClose(): void };

// The screen's controls, for whoever stands by it: a YouTube link puts it on for the whole cinema.
export function CinemaDialog({ screen, show, onLink, onAction, onClose }: Props) {
  const link = useRef<HTMLInputElement>(null);
  useEffect(() => { link.current?.focus(); }, []);
  const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

  return (
    <div className="taverna-dialog" role="dialog" aria-modal="true" aria-labelledby="taverna-cinema-title" onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
      <div className="taverna-board taverna-cinema">
        <header>
          <h2 id="taverna-cinema-title">{screen.name}</h2>
          <button type="button" className="taverna-close" onClick={onClose} aria-label="Fechar">×</button>
        </header>
        <form
          onSubmit={event => {
            event.preventDefault();
            const value = link.current?.value ?? '';
            if (!youtubeId(value)) { link.current?.setCustomValidity('Cole um link do YouTube.'); link.current?.reportValidity(); return; }
            onLink(value);
            onClose();
          }}
        >
          <input ref={link} type="url" inputMode="url" aria-label="Link do YouTube" placeholder="Cole um link do YouTube" onInput={event => event.currentTarget.setCustomValidity('')} />
          <button type="submit" className="ga-btn is-red">Passar na tela</button>
        </form>
        {show ? (
          <div className="taverna-cinema-now">
            <img src={thumbnail(show.videoId)} alt="" />
            <p>{show.playing ? 'Passando agora' : 'Pausado'} · {minutes(at(show))}</p>
            <div role="group" aria-label="Controles da tela">
              <button type="button" onClick={() => onAction('back')} title={`Voltar ${SKIP_SECONDS} s`}>⏪ {SKIP_SECONDS}s</button>
              <button type="button" onClick={() => onAction(show.playing ? 'pause' : 'play')}>{show.playing ? '⏸ Pausar' : '▶ Continuar'}</button>
              <button type="button" onClick={() => onAction('forward')} title={`Avançar ${SKIP_SECONDS} s`}>{SKIP_SECONDS}s ⏩</button>
              <button type="button" onClick={() => onAction('stop')}>⏹ Desligar</button>
            </div>
          </div>
        ) : <p className="taverna-board-empty">A tela está apagada. Cole um link e o filme começa para todo mundo que estiver no cinema.</p>}
      </div>
    </div>
  );
}
