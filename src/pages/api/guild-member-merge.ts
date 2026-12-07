import type { APIRoute } from "astro";
import { sameOrigin } from "../../portal/domain";
import { GuildApiError } from "../../lib/guild-api";
import { contextSession, portalClient } from "../../portal/server";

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
    "A vinculação está pronta no site, mas a migração 009 ainda precisa ser aplicada na API pela equipe. Nenhum cadastro foi alterado. Avise a administração para concluir essa atualização e tente novamente.",
};
export const POST: APIRoute = async (context) => {
  const { request } = context;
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
    const { profile } = await contextSession(context);
    if (!profile) return json({ error: messages.member_authentication_required }, 401);
    if (profile.role !== "admin" || profile.status !== "active")
      return json({ error: messages.guild_admin_required }, 403);
    const client = portalClient(request);
    if (!client) return json({ error: "A Guilda está indisponível." }, 503);
    const data = await request.json();
    if (
      !data ||
      typeof data !== "object" ||
      !["preview", "merge"].includes(data.action)
    )
      return json({ error: "Ação inválida." }, 400);
    const { action, ...input } = data;
    return json(
      await client.send(
        "/admin/member-merges" + (action === "preview" ? "/preview" : ""),
        { method: "POST", body: input },
      ),
    );
  } catch (error) {
    if (error instanceof GuildApiError) {
      const code = String(error.response.code || "guild_api_error");
      return json(
        {
          error:
            messages[code] ??
            "Não foi possível vincular essas contas. Confira os cadastros.",
          code,
        },
        error.status,
      );
    }
    return json(
      { error: "Não foi possível acessar a Guilda. Tente novamente." },
      503,
    );
  }
};
