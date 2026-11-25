import { createHash, createHmac, randomBytes } from "node:crypto";
import { isCharacterId } from "../shared/characters.ts";
import { tavernSecret, type Ticket } from "../shared/ticket.ts";
export type GuildTraveler = Ticket & { connection: string };
export async function guildTavernRequest(
  resource: "/redeem" | "/discover",
  body: unknown,
) {
  const secret = tavernSecret(),
    base = process.env.GUILD_API_BASE_URL?.replace(/\/$/, "");
  if (!secret || !base) throw Error("Taverna API not configured");
  const target = new URL(base);
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password ||
    target.search ||
    target.hash
  )
    throw Error("Invalid Guild API URL");
  const timestamp = String(Date.now()),
    nonce = randomBytes(18).toString("base64url"),
    serialized = JSON.stringify(body),
    digest = createHash("sha256").update(serialized).digest("hex"),
    signature = createHmac("sha256", secret)
      .update([timestamp, nonce, "POST", resource, digest].join("\n"))
      .digest("hex");
  const response = await fetch(base + "/internal/tavern" + resource, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Guild-Timestamp": timestamp,
      "X-Guild-Nonce": nonce,
      "X-Guild-Signature": signature,
    },
    body: serialized,
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok)
    throw Error("Guild Taverna request failed (" + response.status + ")");
  return response.json();
}
export async function redeemGuildTraveler(
  ticket: unknown,
): Promise<GuildTraveler> {
  if (typeof ticket !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(ticket))
    throw Error("Invalid ticket");
  const result = (await guildTavernRequest("/redeem", { ticket })) as {
      traveler?: Record<string, unknown>;
      connection?: unknown;
    },
    p = result?.traveler;
  if (
    !p ||
    typeof p.id !== "string" ||
    !isCharacterId(p.characterId) ||
    typeof p.name !== "string" ||
    typeof result.connection !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(result.connection)
  )
    throw Error("Invalid Guild traveler contract");
  return {
    id: p.id,
    characterId: p.characterId,
    name: p.name.slice(0, 60),
    species: typeof p.species === "string" ? p.species.slice(0, 40) : "",
    className: typeof p.className === "string" ? p.className.slice(0, 40) : "",
    emblem: typeof p.emblem === "string" ? p.emblem.slice(0, 24) : "",
    level:
      typeof p.level === "number" && Number.isInteger(p.level)
        ? Math.max(0, Math.min(99, p.level))
        : 0,
    canPreview: p.canPreview === true,
    connection: result.connection,
    nonce: result.connection,
    exp: Date.now() + 12 * 3600000,
  };
}
