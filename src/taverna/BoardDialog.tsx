import { useEffect, useRef } from 'react';
import { cleanText } from '../../taverna/shared/chat.ts';
import type { Thing } from '../../taverna/shared/map.ts';
import { NOTE_MAX, type Note } from '../../taverna/shared/things.ts';

type Props = {
  board: Thing;
  notes: Note[];
  me: string; // the player's member id: they take down their own notes
  tints: Record<string, string>;
  onPin(text: string): void;
  onUnpin(id: string): void;
  onClose(): void;
};

const when = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// A board's notes, newest first, and a box to leave one. Esc or the button closes it.
export default function BoardDialog({ board, notes, me, tints, onPin, onUnpin, onClose }: Props) {
  const text = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { text.current?.focus(); }, []);

  return (
    <div className="taverna-dialog" role="dialog" aria-modal="true" aria-labelledby="taverna-board-title" onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
      <div className="taverna-board">
        <header>
          <h2 id="taverna-board-title">{board.name}</h2>
          <button type="button" className="taverna-close" onClick={onClose} aria-label="Fechar">×</button>
        </header>
        <form
          onSubmit={event => {
            event.preventDefault();
            const value = cleanText(text.current?.value, NOTE_MAX);
            if (!value) return;
            onPin(value);
            if (text.current) text.current.value = '';
          }}
        >
          <textarea ref={text} maxLength={NOTE_MAX} rows={3} aria-label="Recado" placeholder="Deixe um recado para a Guilda…"
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
          <button type="submit" className="ga-btn is-red">Deixar recado</button>
        </form>
        {notes.length === 0 ? <p className="taverna-board-empty">Nenhum recado ainda. Seja o primeiro!</p> : (
          <ul>
            {[...notes].reverse().map(note => (
              <li key={note.id}>
                <p>{note.text}</p>
                <footer>
                  <b style={{ color: tints[note.emblem] ?? undefined }}>{note.name}</b> · {when.format(note.at)}
                  {note.memberId === me && <button type="button" onClick={() => onUnpin(note.id)}>tirar</button>}
                </footer>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
