import { useEffect, useRef, useState, type FormEvent } from 'react';
import { grantGuildMember, useGuildMember } from '../lib/guild-member';

const PASSWORD = 'VONUBANES';
const SIZE = 56;
const INSET = 8;
const LAP_MS = 18000;

function useMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 720px)');
    const sync = () => setMobile(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return mobile;
}

function goHomeTop() {
  if (window.location.pathname === '/') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  window.location.assign('/');
}

export function CoelhicornioFloater() {
  const mobile = useMobile();
  const member = useGuildMember();
  const [visible, setVisible] = useState(true);
  const [promptOpen, setPromptOpen] = useState(false);
  const [guess, setGuess] = useState('');
  const [taunt, setTaunt] = useState(false);
  const iconRef = useRef<HTMLButtonElement>(null);
  const paused = useRef(false);

  paused.current = promptOpen;

  useEffect(() => {
    if (!mobile || !visible || promptOpen) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const icon = iconRef.current;
    if (!icon) return;

    if (reduce) {
      icon.style.transform = `translate(${INSET}px, ${window.innerHeight - SIZE - INSET}px)`;
      return;
    }

    let frame = 0;
    let origin = performance.now();
    let pausedAt = 0;
    let lost = 0;

    const place = (distance: number) => {
      const spanX = Math.max(1, window.innerWidth - SIZE - INSET * 2);
      const spanY = Math.max(1, window.innerHeight - SIZE - INSET * 2);
      const peri = 2 * (spanX + spanY);
      let walk = ((distance % peri) + peri) % peri;
      let x = INSET;
      let y = INSET + spanY;
      if (walk <= spanY) {
        y = INSET + spanY - walk;
      } else if (walk <= spanY + spanX) {
        y = INSET;
        x = INSET + (walk - spanY);
      } else if (walk <= spanY + spanX + spanY) {
        x = INSET + spanX;
        y = INSET + (walk - spanY - spanX);
      } else {
        y = INSET + spanY;
        x = INSET + spanX - (walk - spanY - spanX - spanY);
      }
      icon.style.transform = `translate(${x}px, ${y}px)`;
    };

    const tick = (now: number) => {
      if (paused.current) {
        if (!pausedAt) pausedAt = now;
        frame = requestAnimationFrame(tick);
        return;
      }
      if (pausedAt) {
        lost += now - pausedAt;
        pausedAt = 0;
      }
      const progress = ((now - origin - lost) % LAP_MS) / LAP_MS;
      const spanX = Math.max(1, window.innerWidth - SIZE - INSET * 2);
      const spanY = Math.max(1, window.innerHeight - SIZE - INSET * 2);
      place(progress * 2 * (spanX + spanY));
      frame = requestAnimationFrame(tick);
    };

    place(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mobile, visible, promptOpen]);

  if (!mobile || !visible || member) return null;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (guess.trim().toUpperCase() === PASSWORD) {
      grantGuildMember();
      setPromptOpen(false);
      setGuess('');
      setVisible(false);
      goHomeTop();
      return;
    }
    setTaunt(true);
    window.setTimeout(() => {
      setPromptOpen(false);
      setVisible(false);
    }, 1400);
  }

  return (
    <>
      {!promptOpen ? (
        <button
          ref={iconRef}
          type="button"
          className="jackalope-floater"
          aria-label="Coelhicórnio"
          onClick={() => {
            setTaunt(false);
            setGuess('');
            setPromptOpen(true);
          }}
        >
          <img src="/coelhicornio.png" alt="" />
        </button>
      ) : null}
      {promptOpen ? (
        <div className="modal-back jackalope-back" role="presentation" onClick={() => setPromptOpen(false)}>
          <div
            className="jackalope-scroll"
            role="dialog"
            aria-labelledby="jackalope-title"
            onClick={(event) => event.stopPropagation()}
          >
            <img className="jackalope-portrait" src="/coelhicornio.png" alt="Coelhicórnio" />
            {taunt ? (
              <p className="jackalope-taunt">Há, boa tentativa</p>
            ) : (
              <form onSubmit={onSubmit}>
                <h2 id="jackalope-title">Você sabe a senha?</h2>
                <label className="field">
                  <span>Senha</span>
                  <input
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={guess}
                    onChange={(event) => setGuess(event.target.value)}
                    autoFocus
                  />
                </label>
                <button type="submit" className="primary-btn jackalope-answer">
                  Responder
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
