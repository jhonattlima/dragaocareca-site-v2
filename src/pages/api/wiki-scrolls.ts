import type { APIRoute } from "astro";
import { createGuildPublicClient } from "../../../compartilhado/guild-api.ts";
import { guildPlaces } from "../../../compartilhado/guild-places.ts";
import { guildBackendConfig } from "../../lib/guild-api";
const client = createGuildPublicClient(guildBackendConfig().url);
export const GET: APIRoute = async ({ url }) => {
  const path = url.searchParams.get("path") ?? "";
  if (path && !guildPlaces.some((place) => place.href === path))
    return Response.json([]);
  const result = await client.list("wiki-scrolls");
  if (!result.available)
    return Response.json([], {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  const rows = result.items.flatMap((row) => {
    const place = guildPlaces.find((place) => place.id === row.wiki_place);
    if (!place) return [];
    const region =
      "region" in place
        ? guildPlaces.find((candidate) => candidate.id === place.region)
        : undefined;
    return !path || place.href === path || region?.href === path
      ? [{ ...row, place }]
      : [];
  });
  return Response.json(rows, {
    headers: {
      "Cache-Control": result.stale ? "no-store" : "public, max-age=15",
    },
  });
};
