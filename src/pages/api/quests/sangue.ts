import type { APIRoute } from "astro";
import sharp from "sharp";
import { contextSession, portalClient } from "../../../portal/server";
import { sameOrigin } from "../../../portal/domain";
export const POST: APIRoute = async (context) => {
  const back = `${context.locals.guild?.guildBase ?? "/membros"}/quests/sangue`;
  if (!sameOrigin(context.request))
    return new Response("Origem inválida.", { status: 403 });
  const { profile } = await contextSession(context);
  const client = portalClient(context.request);
  if (!profile || !client)
    return new Response("Entre na Guilda.", { status: 401 });
  if (profile.role === "pending")
    return new Response("Aguarde a aprovação da conta.", { status: 403 });
  if (
    Number(context.request.headers.get("content-length") || 0) >
    9 * 1024 * 1024
  )
    return context.redirect(`${back}?erro=tamanho`, 303);
  try {
    const form = await context.request.formData(),
      file = form.get("photo");
    if (
      !(file instanceof File) ||
      !file.size ||
      file.size > 8 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      return context.redirect(`${back}?erro=foto`, 303);
    // Decode, orient and strip metadata (including GPS) before saving a photograph.
    const photo = await sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 40_000_000,
    })
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86 })
      .toBuffer();
    const body = new FormData();
    body.set(
      "file",
      new Blob([new Uint8Array(photo)], { type: "image/webp" }),
      "proof.webp",
    );
    body.set("purpose", "blood");
    const uploaded = await client.send<{ id: string }>("/files/upload", {
      method: "POST",
      body,
    });
    await client.send("/quests/health/blood", {
      method: "POST",
      body: { photo_file_id: uploaded.id, shared: form.get("shared") === "on" },
    });
    return context.redirect(`${back}?entregue=1`, 303);
  } catch {
    return context.redirect(`${back}?erro=foto`, 303);
  }
};
