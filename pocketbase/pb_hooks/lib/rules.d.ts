export function supportMonths(periods: Array<{ start_date: string; end_date: string | null }>, today?: string): number;
export function validRating(value: unknown): value is number;
export function validDate(value: string): boolean;
export function normalizePhone(value: unknown): string;
export function maskPhone(phone: unknown): string;
export type Ability = { kind: 'especie' | 'classe' | 'especial'; name: string; effect: string; focus: '' | 'fisico' | 'mental'; limit: string };
export function validAbilities(value: unknown): Ability[] | null;
