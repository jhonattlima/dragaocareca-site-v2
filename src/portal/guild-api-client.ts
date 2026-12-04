export class GuildApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

/** Forward only an opaque Guild session to the configured Guild backend. */
export async function guildApiRequest<T>(
  request: Request,
  path: string,
  input?: unknown,
): Promise<T> {
  const cookie =
    (request.headers.get("cookie") ?? "").match(
      /(?:^|;\s*)dc_auth=([^;]+)/,
    )?.[1] ?? "";
  let token = "";
  try {
    token = decodeURIComponent(cookie);
  } catch {
    throw new GuildApiError(401, "member_authentication_required");
  }
  if (!/^guild_[A-Za-z0-9_-]{43}$/.test(token))
    throw new GuildApiError(401, "member_authentication_required");
  const base = new URL(
    (
      process.env.GUILD_API_BASE_URL || "https://api.dragaocareca.com/v1/guild"
    ).replace(/\/$/, "") + "/",
  );
  if (
    base.username ||
    base.password ||
    !["https:", "http:"].includes(base.protocol)
  )
    throw new Error("Invalid Guild API URL");
  const response = await fetch(new URL(path.replace(/^\//, ""), base), {
    method: input === undefined ? "GET" : "POST",
    headers: {
      Authorization: "Bearer " + token,
      ...(input === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: input === undefined ? undefined : JSON.stringify(input),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new GuildApiError(
      response.status,
      String(data.code ?? data.error ?? "guild_api_error"),
    );
  return data as T;
}
