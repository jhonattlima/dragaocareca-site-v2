import { useEffect, useRef, useState } from 'react';
import { useGuildMember } from '../lib/guild-member';
import { PODCAST_SITE, PODCAST_SPOTIFY } from '../lib/podcast';

const PEEK = 72;

function closedOffset() {
  return window.innerHeight * 0.8 - PEEK;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function PodcastDrawer() {
  const member = useGuildMember();
  const [open, setOpen] = useState(false);
  const [dragY, setDragY] = useState<number | null>(null);
  const startY = useRef(0);
  const startOffset = useRef(0);
  const dragged = useRef(false);
  const dragging = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    dragged.current = false;
    dragging.current = true;
    startY.current = event.clientY;
    startOffset.current = open ? 0 : closedOffset();
    setDragY(startOffset.current);

    const onMove = (moveEvent: PointerEvent) => {
      if (!dragging.current) return;
      const delta = moveEvent.clientY - startY.current;
      if (Math.abs(delta) > 8) dragged.current = true;
      setDragY(clamp(startOffset.current + delta, 0, closedOffset()));
    };

    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (!dragging.current) return;
      dragging.current = false;
      const delta = upEvent.clientY - startY.current;
      const next = clamp(startOffset.current + delta, 0, closedOffset());
      if (!dragged.current) {
        setDragY(null);
        setOpen((current) => !current);
        return;
      }
      setOpen(next < closedOffset() * 0.55);
      setDragY(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  const backdropOn = open || (dragY !== null && dragY < closedOffset() * 0.85);

  if (member) return null;

  return (
    <>
      {backdropOn ? (
        <div className="dc-drawer-back" onClick={() => setOpen(false)} role="presentation" />
      ) : null}
      <div
        className={`dc-drawer${open ? ' is-open' : ''}${dragY !== null ? ' is-dragging' : ''}`}
        style={dragY !== null ? { transform: `translateY(${dragY}px)` } : undefined}
        role={open ? 'dialog' : undefined}
        aria-modal={open}
        aria-labelledby="dc-drawer-title"
      >
        <div className="dc-drawer-peek" onPointerDown={onPointerDown} role="button" tabIndex={0} aria-expanded={open} aria-controls="dc-podcast-content" aria-label={open ? 'Fechar apresentação do podcast' : 'Conhecer o podcast Dragão Careca'} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setOpen(current => !current); } }}>
          <span className="dc-drawer-hint" aria-hidden="true">
            <span className="dc-drawer-chevron" />
            <span className="dc-drawer-chevron" />
          </span>
          <p id="dc-drawer-title" className="dc-drawer-ask">
            Não conhece o Dragão Careca?
          </p>
          <p className="dc-drawer-tease">Conheça o podcast da nossa Guilda.</p>
        </div>
        <div className="dc-drawer-card" id="dc-podcast-content" inert={!open && dragY === null}>
          <img className="dc-drawer-logo" src="/portal/logo-dragao-careca.png" alt="Logo do Dragão Careca Podcast" />
          <p className="dc-drawer-kicker">Podcast</p>
          <h2 className="dc-drawer-name">Dragão Careca</h2>
          <p className="dc-drawer-lead">
            Um podcast de humor e cultura pop inspirado em RPG, onde aventureiros desbravam filmes, jogos, séries e
            histórias absurdas da vida nerd.
          </p>
          <p>
            Toda semana a mesa se junta para nostalgia, entrevistas curiosas e leitura de pergaminhos dos ouvintes — no
            ar desde 2019, com Tiamat, Troah, Bron e Galdrim.
          </p>
          <p>Se o Top 5 te trouxe até a guilda, o programa é o acampamento.</p>
        </div>
        <div className="dc-drawer-actions" inert={!open && dragY === null}>
          <a className="dc-drawer-spotify" href={PODCAST_SPOTIFY} target="_blank" rel="noopener noreferrer">
            Abrir no Spotify
          </a>
          <a className="dc-drawer-site" href={PODCAST_SITE} target="_blank" rel="noopener noreferrer">
            Visitar site
          </a>
        </div>
      </div>
    </>
  );
}
