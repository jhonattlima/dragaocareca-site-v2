import { canonicalGuildUrl } from "../lib/guild-api.ts";
// Resolve canonical API media paths before the DTO reaches a browser on a different origin.
export function normalizeFilmDto<T>(payload: T): T {
  if (!payload || typeof payload !== "object") return payload;
  const value = payload as Record<string, any>;
  const person = (entry: any) =>
    entry && typeof entry === "object"
      ? { ...entry, avatar: canonicalGuildUrl(entry.avatar) }
      : null;
  const film = (entry: any) => ({
    ...entry,
    poster: canonicalGuildUrl(entry.poster),
    backdrop: canonicalGuildUrl(entry.backdrop),
    picker: person(entry.picker),
    ...(entry.people
      ? {
          people: Object.fromEntries(
            Object.entries(entry.people).map(([id, p]) => [id, person(p)]),
          ),
        }
      : {}),
  });
  return {
    ...value,
    ...(Array.isArray(value.films) ? { films: value.films.map(film) } : {}),
    ...(value.film ? { film: film(value.film) } : {}),
  } as T;
}
