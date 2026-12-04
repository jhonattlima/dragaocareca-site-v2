import type { GuildApiClient } from "../lib/guild-api";
const fields = [
  "title",
  "description",
  "proof",
  "audience",
  "repeat",
  "interval_hours",
  "xp",
  "starts_at",
  "ends_at",
  "published",
  "image_file_id",
] as const;
export function manualQuestPayload(value: Record<string, unknown>) {
  return Object.fromEntries(
    fields
      .filter((key) => value[key] !== undefined)
      .map((key) => [key, value[key]]),
  );
}
export function manualProjection(row: Record<string, any>) {
  return {
    ...row,
    created: row.created_at,
    updated: row.updated_at,
    profile_id: row.member_id,
    image: row.image_file_id,
    photo: row.photo_file_id,
  };
}
export async function manualManagement(
  client: Pick<GuildApiClient, "send">,
  action: string,
  value: Record<string, any> = {},
) {
  if (action === "quests") {
    const collect = async (path: string) => {
      const rows: any[] = [];
      for (let offset = 0; offset <= 10000; offset += 100) {
        const page = await client.send<{ items: any[] }>(
          `${path}?limit=100&offset=${offset}`,
        );
        rows.push(...page.items.map(manualProjection));
        if (page.items.length < 100) return rows;
      }
      throw Error("Há registros demais para esta consulta.");
    };
    const [quests, submissions] = await Promise.all([
      collect("/manual-quests"),
      collect("/me/manual-submissions"),
    ]);
    return { quests, submissions };
  }
  if (action === "save-quest")
    return client.send(
      value.id
        ? "/manual-quests/" + encodeURIComponent(value.id)
        : "/manual-quests",
      { method: value.id ? "PATCH" : "POST", body: manualQuestPayload(value) },
    );
  if (action === "submit")
    return client.send("/manual-submissions", {
      method: "POST",
      body: {
        quest: value.quest,
        text: value.text || "",
        ...(value.photo_file_id ? { photo_file_id: value.photo_file_id } : {}),
      },
    });
  if (action === "revoke")
    return client.send(
      "/manual-submissions/" + encodeURIComponent(value.id) + "/revoke",
      { method: "POST", body: { reason: value.reason } },
    );
  throw Error("Ação de missão inválida.");
}
