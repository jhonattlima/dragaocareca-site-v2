import { PUBLIC_API_BASE } from "../../../compartilhado/public-api.ts";
import {
  createGuildPublicClient,
  guildBaseUrl,
} from "../../../compartilhado/guild-api.ts";

// Separate from GUILD_URL: that variable is the member-app navigation destination, never a data backend.
export const GUILD_API_BASE = guildBaseUrl(
  process.env.GUILD_API_BASE_URL?.trim() ||
    new URL("../guild", PUBLIC_API_BASE + "/").href,
);
export const publicGuild = createGuildPublicClient(GUILD_API_BASE);
export const guildRoster = () => publicGuild.list("members");
