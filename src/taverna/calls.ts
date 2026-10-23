import type { Room } from '@colyseus/sdk';
import { CALL_RADIUS, type Signal, type SignalEvent } from '../../taverna/shared/calls.ts';

type Kind = 'audio' | 'video';
type Peer = {
  pc: RTCPeerConnection;
  polite: boolean; // gives way when both sides offer at once
  makingOffer: boolean;
  ignoreOffer: boolean;
  stream: MediaStream | null; // what the other member sends
  senders: Partial<Record<Kind, RTCRtpSender>>;
};

const CONSTRAINTS: Record<Kind, MediaStreamConstraints> = {
  audio: { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
  video: { video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 }, facingMode: 'user' } },
};

// The player's calls with the members in reach (taverna/shared/calls.ts), browser to browser. Either
// side may start a call: this follows WebRTC's "perfect negotiation", where the browser with the larger
// session id gives way when both offer at once. The room server carries the signals.
export class Calls {
  private readonly peers = new Map<string, Peer>();
  readonly local = new MediaStream(); // the player's microphone and camera, when on
  private readonly stopListening: () => void;

  constructor(private readonly room: Room, private readonly ice: RTCIceServer[], private readonly onChange: () => void) {
    this.stopListening = room.onMessage('signal', (event: SignalEvent) => void this.signal(event.from, event.signal));
  }

  // The members within reach, by session id, with their distance in cells (from the map). Those within
  // CALL_RADIUS get a call; those no longer listed (gone too far, or to another map) are hung up.
  reach(distances: Map<string, number>) {
    for (const [id, distance] of distances) if (distance <= CALL_RADIUS && !this.peers.has(id)) this.call(id);
    for (const id of [...this.peers.keys()]) if (!distances.has(id)) this.hangUp(id);
  }

  // What each call sends back, by session id.
  streams() {
    return new Map([...this.peers].flatMap(([id, peer]) => (peer.stream ? [[id, peer.stream] as const] : [])));
  }

  // Turns the microphone or the camera on or off, for every call at once. Throws when the browser
  // refuses (no permission, no device).
  async setMedia(kind: Kind, on: boolean) {
    for (const track of this.local.getTracks()) if (track.kind === kind) { track.stop(); this.local.removeTrack(track); }
    if (on) {
      const [track] = (await navigator.mediaDevices.getUserMedia(CONSTRAINTS[kind])).getTracks();
      this.local.addTrack(track);
    }
    for (const peer of this.peers.values()) this.send(peer);
    this.onChange();
  }

  destroy() {
    this.stopListening();
    for (const id of [...this.peers.keys()]) this.hangUp(id);
    for (const track of this.local.getTracks()) track.stop();
  }

  private call(id: string) {
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    const peer: Peer = { pc, polite: this.room.sessionId > id, makingOffer: false, ignoreOffer: false, stream: null, senders: {} };
    this.peers.set(id, peer);
    pc.onnegotiationneeded = async () => {
      try {
        peer.makingOffer = true;
        await pc.setLocalDescription();
        this.signalTo(id, { description: pc.localDescription!.toJSON() });
      } catch (error) {
        console.warn('[taverna] chamada: oferta', error);
      } finally {
        peer.makingOffer = false;
      }
    };
    pc.onicecandidate = ({ candidate }) => { if (candidate) this.signalTo(id, { candidate: candidate.toJSON() }); };
    pc.ontrack = ({ streams: [stream] }) => { peer.stream = stream ?? null; this.onChange(); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') pc.restartIce(); };
    this.send(peer);
    this.onChange();
    return peer;
  }

  private hangUp(id: string) {
    this.peers.get(id)?.pc.close();
    this.peers.delete(id);
    this.onChange();
  }

  // The player's tracks on a call: a track turned off leaves its sender silent, so turning it back on
  // needs no new negotiation.
  private send(peer: Peer) {
    for (const kind of ['audio', 'video'] as const) {
      const track = this.local.getTracks().find(item => item.kind === kind) ?? null, sender = peer.senders[kind];
      if (sender) void sender.replaceTrack(track);
      else if (track) peer.senders[kind] = peer.pc.addTrack(track, this.local);
    }
  }

  private signalTo(to: string, signal: Signal) { this.room.send('signal', { to, signal }); }

  // A member in reach calling (or answering): their browser sends offers, answers and candidates. Only
  // an offer starts a call here; stray candidates of a call already hung up are dropped.
  private async signal(from: string, { description, candidate }: Signal) {
    const peer = this.peers.get(from) ?? (description?.type === 'offer' ? this.call(from) : null);
    if (!peer) return;
    const { pc } = peer;
    try {
      if (description) {
        const collision = description.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
        peer.ignoreOffer = !peer.polite && collision;
        if (peer.ignoreOffer) return;
        await pc.setRemoteDescription(description as RTCSessionDescriptionInit);
        if (description.type === 'offer') {
          await pc.setLocalDescription();
          this.signalTo(from, { description: pc.localDescription!.toJSON() });
        }
      } else if (candidate) {
        await pc.addIceCandidate(candidate as RTCIceCandidateInit).catch(error => { if (!peer.ignoreOffer) throw error; });
      }
    } catch (error) {
      console.warn('[taverna] chamada: sinal', error);
    }
  }
}
