import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFilmDto } from "../../src/portal/film-dto.ts";
test("film room resolves nested API media without exposing internal hostname or altering conversation state", () => {
  const room = {
    version: "fixture",
    film: {
      id: "film",
      poster: "/v1/guild/public/files/poster",
      backdrop: "https://images.invalid/backdrop.jpg",
      picker: { name: "Picker", avatar: "/v1/guild/public/files/avatar" },
      people: {
        member: { name: "Member", avatar: "/v1/guild/public/files/member" },
        blocked: null,
      },
    },
    messages: [
      { id: "message", body: "Fixture", phase: "durante", moment: 12 },
    ],
    me: { minute: 12 },
  };
  const normalized = normalizeFilmDto(room);
  assert.equal(
    normalized.film.poster,
    "https://api.dragaocareca.com/v1/guild/public/files/poster",
  );
  assert.equal(
    normalized.film.people.member.avatar,
    "https://api.dragaocareca.com/v1/guild/public/files/member",
  );
  assert.equal(normalized.film.people.blocked, null);
  assert.deepEqual(normalized.messages, room.messages);
  assert.equal(room.film.poster, "/v1/guild/public/files/poster");
  assert.deepEqual(normalizeFilmDto({ version: "unchanged", same: true }), {
    version: "unchanged",
    same: true,
  });
});
test("film shelf drops unsafe media URLs", () => {
  const value = normalizeFilmDto({
    films: [
      {
        poster: "javascript:alert(1)",
        backdrop: "//evil.invalid/image",
        picker: { avatar: "https://user:secret@evil.invalid/image" },
      },
    ],
  });
  assert.equal(value.films[0].poster, "");
  assert.equal(value.films[0].backdrop, "");
  assert.equal(value.films[0].picker.avatar, "");
});
