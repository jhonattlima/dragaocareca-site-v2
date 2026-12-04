import type { APIRoute } from "astro";
import { sameOrigin } from "../../portal/domain";
import { GuildApiError, guildApiRequest } from "../../portal/guild-api-client";

const messages: Record<string, string> = {
  member_authentication_required: "Entre novamente na Guilda para continuar.",
  guild_admin_required: "Esta ação é exclusiva da administração.",
  keep_oldest_member:
    "Escolha o cadastro mais antigo como a conta que continua.",
  merge_preview_changed:
    "Os dados mudaram. Confira uma nova prévia antes de unir.",
  member_already_merged: "Esse login já foi vinculado a outra conta.",
  merge_target_unavailable:
    "A conta principal deve ser um membro ativo e aprovado.",
  merge_source_unavailable: "Confira a situação da conta duplicada.",
  merge_admin_conflict:
    "Uma conta administradora precisa ser vinculada a outra conta administradora.",
  member_tools_not_provisioned:
    "A atualização de vinculação de contas ainda precisa ser ativada no servidor.",
};
export const POST: APIRoute = async ({ request }) => {
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  if (!sameOrigin(request)) return json({ error: "Origem inválida." }, 403);
  try {
    const data = await request.json();
    if (
      !data ||
      typeof data !== "object" ||
      !["preview", "merge"].includes(data.action)
    )
      return json({ error: "Ação inválida." }, 400);
    const { action, ...input } = data;
    return json(
      await guildApiRequest(
        request,
        "admin/member-merges" + (action === "preview" ? "/preview" : ""),
        input,
      ),
    );
  } catch (error) {
    if (error instanceof GuildApiError)
      return json(
        {
          error:
            messages[error.code] ??
            "Não foi possível vincular essas contas. Confira os cadastros.",
          code: error.code,
        },
        error.status,
      );
    return json(
      { error: "Não foi possível acessar a Guilda. Tente novamente." },
      503,
    );
  }
};
