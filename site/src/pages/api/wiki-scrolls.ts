import type { APIRoute } from "astro";
import { publicGuild } from "../../lib/guild-api";
import { guildPlaces } from "../../../../compartilhado/guild-places.ts";

export const GET: APIRoute = async ({ url }) => {
  const path = url.searchParams.get("path") ?? "";
  if (path && !guildPlaces.some((p) => p.href === path))
    return Response.json([]);
  const result = await publicGuild.list("wiki-scrolls");
  if (!result.available)
    return Response.json([], {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  const rows = result.items.flatMap((row) => {
    const place = guildPlaces.find((p) => p.id === row.wiki_place);
    if (!place) return [];
    const region =
      "region" in place
        ? guildPlaces.find((p) => p.id === place.region)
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
