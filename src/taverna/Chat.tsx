import { useEffect, useRef, useState, type RefObject } from 'react';
import { CHAT_MAX, cleanText, type ChatKind, type ChatLine } from '../../taverna/shared/chat.ts';
import { MAPS } from '../../taverna/shared/map.ts';

const ICONS: Record<ChatKind, string> = { fala: '', dado: '🎲 ', dardo: '🎯 ', carinho: '👁️ ' };

type Props = {
  lines: ChatLine[];
  here: string; // the map the player is on: lines said elsewhere say where
  tints: Record<string, string>;
  input: RefObject<HTMLInputElement | null>;
  onSend(text: string): void;
  onClose(): void;
};

// The headquarters' conversation: everything said anywhere in it, newest at the bottom. Enter (on the
// map) opens the box, Enter sends and goes back to walking, Esc goes back without sending. What people
// type and what happens (dice, darts) are two tabs.
export default function Chat({ lines, here, tints, input, onSend, onClose }: Props) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      // Keep a focused composer or an unsent draft. Never discard typed text on a timer.
      if (input.current?.value.trim()) timer = setTimeout(check, 8000);
      else { input.current?.blur(); close.current(); }
    };
    timer = setTimeout(check, 8000);
    return () => clearTimeout(timer);
  }, [input]);
  const log = useRef<HTMLOListElement>(null);
  const [tab, setTab] = useState<'conversas' | 'notificacoes'>('conversas');
  const shown = lines.filter(line => (line.kind === 'fala') === (tab === 'conversas'));
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines, tab]);

  return (
    <section className="taverna-chat" aria-label="Conversa da sede">
      <div className="taverna-chat-tabs" role="tablist" aria-label="Mensagens">
        {(['conversas', 'notificacoes'] as const).map(key => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-on' : ''}
            onPointerDown={event => event.preventDefault()} onClick={() => setTab(key)}>
            {key === 'conversas' ? 'Conversas' : 'Notificações'}
          </button>
        ))}
      </div>
      <ol ref={log} className="taverna-chat-log" aria-live="polite">
        {tab === 'notificacoes' && shown.length === 0 && <li className="is-tip">Dados rolados e dardos lançados aparecem aqui.</li>}
        {tab === 'conversas' && shown.length === 0 && (
          <li className="is-tip">
            <span className="for-keys">Setas ou WASD andam, Shift corre e Enter abre a conversa. Aproxime-se das portas para mudar de sala.</span>
            <span className="for-touch">Toque no mapa para andar. Aproxime-se das portas para mudar de sala.</span>
          </li>
        )}
        {shown.map(line => (
          <li key={line.id} className={line.kind === 'fala' ? '' : 'is-roll'}>
            <b style={{ color: tints[line.emblem] ?? undefined }}>{line.name}</b>
            {line.map !== here && <small> · {MAPS[line.map]?.name ?? 'sede'}</small>}{' '}
            {ICONS[line.kind] && <span aria-hidden="true">{ICONS[line.kind]}</span>}
            {line.text}
          </li>
        ))}
      </ol>
      <form
        onSubmit={event => {
          event.preventDefault();
          const text = cleanText(input.current?.value);
          if (text) onSend(text);
          if (input.current) input.current.value = '';
          input.current?.blur();
        }}
      >
        <input
          ref={input}
          type="text"
          maxLength={CHAT_MAX}
          enterKeyHint="send"
          autoComplete="off"
          aria-label="Mensagem"
          placeholder="Diga algo… (/rolar 1d20 rola dados)"
          onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.value = ''; event.currentTarget.blur(); onClose(); } }}
        />
      </form>
    </section>
  );
}
