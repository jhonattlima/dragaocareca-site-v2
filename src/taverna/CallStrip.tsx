import { useEffect, useRef } from 'react';
import { volumeAt } from '../../taverna/shared/calls.ts';
import type { Nearby } from './game';

type Props = {
  me: { mic: boolean; cam: boolean; stream: MediaStream };
  nearby: Nearby[];
  streams: Map<string, MediaStream>;
  tints: Record<string, string>;
};

// One person in the call: their camera, or their initial when it is off. The sound plays either way,
// louder the closer they are.
function Tile({ name, stream, mic, cam, volume, color, muted }: { name: string; stream: MediaStream | undefined; mic: boolean; cam: boolean; volume: number; color?: string; muted?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = video.current;
    if (el && el.srcObject !== (stream ?? null)) el.srcObject = stream ?? null;
  }, [stream]);
  useEffect(() => { if (video.current) video.current.volume = volume; }, [volume]);
  return (
    <figure className={`taverna-tile${cam ? '' : ' is-voice'}${muted ? ' is-me' : ''}`}>
      <video ref={video} autoPlay playsInline muted={muted} />
      {!cam && <span className="taverna-tile-face" style={{ borderColor: color }} aria-hidden="true">{name.slice(0, 1)}</span>}
      <figcaption>{mic ? '' : <span title="Microfone desligado">🔇 </span>}{name}</figcaption>
    </figure>
  );
}

// The call strip down the right side of the map: the player (while their microphone or camera is on) and the
// members in reach who have theirs on.
export default function CallStrip({ me, nearby, streams, tints }: Props) {
  const others = nearby.filter(person => (person.mic || person.cam) && streams.has(person.sessionId));
  if (!me.mic && !me.cam && others.length === 0) return null;
  return (
    <div className="taverna-calls" aria-label="Conversa por voz e vídeo">
      {(me.mic || me.cam) && <Tile name="Você" stream={me.stream} mic={me.mic} cam={me.cam} volume={0} muted />}
      {others.map(person => (
        <Tile key={person.sessionId} name={person.name} stream={streams.get(person.sessionId)} mic={person.mic} cam={person.cam} volume={volumeAt(person.distance)} color={tints[person.emblem]} />
      ))}
    </div>
  );
}
