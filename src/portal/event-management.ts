import type { GuildApiClient } from "../lib/guild-api";
import { manualProjection } from "./manual-quests.ts";
export async function eventManagement(
  client: Pick<GuildApiClient, "send">,
  action: string,
  value: Record<string, any> = {},
) {
  if (action === "events")
    return (await client.send<{ items: any[] }>("/events")).items;
  if (action === "archive")
    return (
      await client.send<{ items: any[] }>("/me/scroll-discoveries")
    ).items.map(manualProjection);
  if (action === "stats")
    return (await client.send<{ items: any[] }>("/admin/events/participation"))
      .items;
  if (action === "admin") {
    const data = await client.send<Record<string, any>>(
      "/admin/events/overview",
    );
    for (const key of [
      "scrolls",
      "events",
      "items",
      "finds",
      "quests",
      "submissions",
    ])
      data[key] = data[key].map(manualProjection);
    data.audit = data.audit.map((row: Record<string, any>) => ({
      ...manualProjection(row),
      actor: row.actor_id,
      target: row.target_id,
    }));
    return data;
  }
  if (action === "save-find")
    return client.send(
      "/scroll-discoveries/" + encodeURIComponent(value.id) + "/save",
      { method: "POST", body: {} },
    );
  const fields =
    action === "save-scroll"
      ? ["title", "body", "author", "wiki_place", "archived"]
      : action === "save-event"
        ? [
            "title",
            "starts_at",
            "ends_at",
            "published",
            "xp",
            "first_bonus",
            "items",
          ]
        : null;
  if (!fields) throw Error("Ação de evento inválida.");
  const body = Object.fromEntries(
    fields
      .filter((key) => value[key] !== undefined)
      .map((key) => [
        key,
        key === "items"
          ? value[key].map((item: Record<string, unknown>) => ({
              scroll: item.scroll,
              object_id: item.object_id,
            }))
          : value[key],
      ]),
  );
  const resource = action === "save-scroll" ? "/scrolls" : "/events";
  return client.send(
    resource + (value.id ? "/" + encodeURIComponent(value.id) : ""),
    { method: value.id ? "PATCH" : "POST", body },
  );
}
