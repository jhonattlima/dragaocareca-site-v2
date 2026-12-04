// Server-side member transport. It never knows podcast-admin tokens or PocketBase authentication.
export type GuildRecord = { id: string; [key: string]: any };
export function guildErrorMessage(
  status: number,
  response: Record<string, any> = {},
) {
  if (
    response.code === "invalid_game_move" &&
    typeof response.message === "string" &&
    response.message.length <= 600
  )
    return response.message;
  const messages: Record<string, string> = {
    stale_game_version:
      "Outra aba atualizou este jogo. Recarregue a página para continuar.",
    new_game_day: "Um novo desafio começou. Recarregue a página para jogar.",
    game_already_finished: "Você já concluiu o jogo de hoje. Volte amanhã!",
    game_request_conflict:
      "Esta jogada não corresponde à tentativa anterior. Recarregue a página.",
    game_unavailable: "Este desafio ainda está em preparação.",
    member_authentication_required: "Sua sessão terminou. Entre de novo.",
    member_session_expired: "Sua sessão terminou. Entre de novo.",
    membership_pending: "Sua conta ainda aguarda aprovação da equipe.",
    guilder_required: "Esta ação está disponível para Guilders.",
    guild_admin_required: "Acesso exclusivo da administração da Guilda.",
    sheet_sealed:
      "Sua ficha foi selada. Peça à equipe para alterar atributo ou habilidades.",
    unowned_upload:
      "A imagem não pertence a este formulário. Escolha o arquivo novamente.",
    invalid_image: "Use uma imagem JPEG, PNG ou WebP válida.",
    invalid_image_size: "A imagem deve ter no máximo 2 MB.",
    invalid_upload: "Confira o arquivo de imagem e tente novamente.",
    image_type_mismatch:
      "O conteúdo da imagem não corresponde ao formato informado.",
    message_rate_limited:
      "Espere alguns segundos antes de enviar outra mensagem.",
    message_not_owned:
      "Só quem escreveu ou a administração pode remover esta mensagem.",
    birthday_wall_closed:
      "O mural abre no aniversário do membro, quando a data estiver visível.",
    contact_already_defined:
      "Seu e-mail já foi definido. Fale com a equipe para alterá-lo.",
    contact_unavailable: "Este contato não está disponível. Fale com a equipe.",
    slug_unavailable: "Este endereço de perfil já está em uso.",
    another_admin_required:
      "Outro administrador precisa alterar seu próprio acesso.",
    review_already_exists:
      "Você já avaliou este filme. Edite sua avaliação existente.",
    achievement_already_awarded: "Este feito já foi concedido ao membro.",
    ambiguous_contact:
      "A equipe precisa conferir seu cadastro antes de vincular o login.",
    member_not_registered:
      "Seu cadastro ainda não foi encontrado. Fale com a equipe.",
    validation_error: "Confira os dados preenchidos e tente novamente.",
  };
  if (typeof response.code === "string" && messages[response.code])
    return messages[response.code]!;
  if (status === 401) return "Sua sessão terminou. Entre de novo.";
  if (status === 413) return "O arquivo excedeu o tamanho permitido.";
  if (status === 429)
    return "Aguarde alguns instantes antes de tentar novamente.";
  return status >= 500
    ? "A taverna não respondeu agora. Tente de novo em instantes."
    : "Não foi possível concluir esta ação. Confira os dados e tente novamente.";
}
export class GuildApiError extends Error {
  readonly status: number;
  readonly response: Record<string, any>;
  readonly url: string;
  constructor(status: number, response: Record<string, any> = {}, url = "") {
    super(guildErrorMessage(status, response));
    this.status = status;
    this.response = response;
    this.url = url;
  }
}
export function guildBackendConfig() {
  const value =
    process.env.GUILD_API_BASE_URL?.trim() ||
    "https://api.dragaocareca.com/v1/guild";
  const base = new URL(value);
  if (
    !["https:", "http:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    throw new Error("Invalid Guild API URL");
  return {
    url: base.href.replace(/\/+$/, ""),
    configured: process.env.PORTAL_ENABLED !== "false",
  };
}
export function guildCookieName(url: URL) {
  return url.protocol === "https:"
    ? "__Host-dc_guild_session"
    : "dc_guild_session";
}
export function guildOidcCookie(provider: "google" | "telegram", url: URL) {
  return url.protocol === "https:"
    ? "__Host-dc_guild_oidc_" + provider
    : "dc_guild_oidc_" + provider;
}
export function canonicalGuildUrl(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  if (value.startsWith("/v1/guild/public/files/"))
    return new URL(
      value,
      process.env.GUILD_PUBLIC_API_BASE_URL || "https://api.dragaocareca.com",
    ).href;
  if (value.startsWith("/v1/guild/files/"))
    return "/api/guild-file/" + encodeURIComponent(value.split("/").at(-1)!);
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\"))
    return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
export function normalizeGuildRecord(row: GuildRecord) {
  const value: GuildRecord = {
    ...row,
    profile_id: row.member_id ?? row.profile_id,
    created_at: row.created_at ?? row.created ?? "",
    updated_at: row.updated_at ?? row.updated ?? "",
  };
  if (row.kind === "blood") value.next_day = row.next_eligible_day ?? "";
  if ("event_key" in row) {
    value.quest = row.event_key;
    value.xp = row.delta_xp;
  }
  for (const key of [
    "avatar_url",
    "image_url",
    "badge_image_url",
    "poster_url",
    "photo_url",
  ])
    if (key in value) value[key] = canonicalGuildUrl(value[key]);
  return value;
}
export class GuildApiClient {
  token = "";
  profile: GuildRecord | null = null;
  readonly base: string;
  constructor(base = guildBackendConfig().url) {
    this.base = base;
  }
  async send<T = unknown>(
    resource: string,
    options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
  ): Promise<T> {
    if (
      !resource.startsWith("/") ||
      resource.startsWith("//") ||
      resource.includes("\\") ||
      resource.split("?")[0]!.split("/").includes("..")
    )
      throw new Error("Invalid Guild resource");
    const headers: Record<string, string> = { Accept: "application/json" };
    if (this.token) headers.Authorization = "Bearer " + this.token;
    const isForm = options.body instanceof FormData;
    if (options.body !== undefined && !isForm)
      headers["Content-Type"] = "application/json";
    const response = await fetch(this.base + resource, {
      method: options.method ?? "GET",
      headers,
      ...(options.body === undefined
        ? {}
        : {
            body: isForm
              ? (options.body as FormData)
              : JSON.stringify(options.body),
          }),
      signal: options.signal ?? AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) {
      let body: Record<string, any> = {};
      try {
        const parsed = await response.json();
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
          body = parsed;
      } catch {}
      throw new GuildApiError(response.status, body, resource.split("?")[0]);
    }
    return response.status === 204
      ? (undefined as T)
      : ((await response.json()) as T);
  }
  async file(fileId: string) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(fileId)) throw new GuildApiError(404);
    const response = await fetch(
      this.base + "/files/" + encodeURIComponent(fileId),
      {
        headers: { Authorization: "Bearer " + this.token },
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      },
    );
    if (!response.ok) throw new GuildApiError(response.status);
    return response;
  }
}
