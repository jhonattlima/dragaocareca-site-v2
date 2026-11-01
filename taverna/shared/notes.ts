import { cleanText } from './chat.ts';
import { NOTE_MAX, type Note } from './things.ts';

// A calendar day in Brasilia, including across midnight UTC. Deleting a note does not reset the limit.
export const noteDay = (now = Date.now()) => new Date(now - 3 * 3600000).toISOString().slice(0, 10);
export function latestNotes(notes: Note[]): Note[] {
  const latest = new Map<string, Note>();
  for (const note of notes) if (!latest.has(note.memberId) || latest.get(note.memberId)!.at < note.at)
    latest.set(note.memberId, { ...note, text: cleanText(note.text, NOTE_MAX) });
  return [...latest.values()].sort((a, b) => a.at - b.at);
}
export function pinNote(notes: Note[], lastDay: string | undefined, note: Note) {
  if (lastDay === noteDay(note.at) || notes.some(n => n.memberId === note.memberId && noteDay(n.at) === noteDay(note.at)))
    return { ok: false as const, notes, message: 'Você já deixou seu recado hoje. Amanhã pode substituir por outro.' };
  const text = cleanText(note.text, NOTE_MAX);
  if (!text) return { ok: false as const, notes, message: 'Escreva um recado de até 200 caracteres.' };
  return { ok: true as const, notes: [...notes.filter(n => n.memberId !== note.memberId), { ...note, text }] };
}
