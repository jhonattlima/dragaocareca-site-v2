import { timingSafeEqual } from 'node:crypto';
type Person = {memberId:string};
const live = new Map<string, () => Person[]>();
export function trackPresence(id:string, people:() => Person[]) { live.set(id,people);return () => live.delete(id); }
export const presenceCount = () => new Set([...live.values()].flatMap(people => people().map(p => p.memberId))).size;
export function presenceAuthorized(value: unknown, secret = process.env.TAVERNA_SECRET || '') {
  return typeof value === 'string' && secret.length>=32 && Buffer.byteLength(value)===Buffer.byteLength(secret)
    && timingSafeEqual(Buffer.from(value),Buffer.from(secret));
}
