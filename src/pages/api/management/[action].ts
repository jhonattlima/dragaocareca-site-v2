import type { APIRoute } from "astro";
import sharp from "sharp";
import { contextSession, portalClient } from "../../../portal/server";
import { sameOrigin } from "../../../portal/domain";
import { eventManagement } from "../../../portal/event-management";
import { manualManagement } from "../../../portal/manual-quests";
const actions = [
  "events",
  "archive",
  "quests",
  "admin",
  "stats",
  "save-scroll",
  "save-event",
  "save-quest",
  "save-find",
  "submit",
  "revoke",
];
export const ALL: APIRoute = async (context) => {
  const action = context.params.action || "";
  if (!actions.includes(action)) return new Response("", { status: 404 });
  const { profile } = await contextSession(context),
    client = portalClient(context.request);
  if (!profile || !client) return new Response("", { status: 401 });
  if (
    [
      "admin",
      "stats",
      "save-scroll",
      "save-event",
      "save-quest",
      "revoke",
    ].includes(action) &&
    profile.role !== "admin"
  )
    return new Response("", { status: 403 });
  if (!["GET", "POST"].includes(context.request.method))
    return new Response("", { status: 405 });
  if (context.request.method === "POST" && !sameOrigin(context.request))
    return new Response("", { status: 403 });
  try {
    let body: FormData | object | undefined;
    if (context.request.method === "POST") {
      if (
        Number(context.request.headers.get("content-length") || 0) >
        9 * 1024 * 1024
      )
        return Response.json(
          { error: "Arquivo muito grande." },
          { status: 413 },
        );
      if (
        context.request.headers
          .get("content-type")
          ?.includes("multipart/form-data")
      ) {
        const form = await context.request.formData();
        const upload = new FormData();
        body = upload;
        upload.set("payload", String(form.get("payload") || "{}"));
        for (const key of ["image", "photo"]) {
          const file = form.get(key);
          if (file instanceof File && file.size) {
            if (file.size > 8 * 1024 * 1024)
              throw Error("Imagem deve ter até8MB.");
            const image = await sharp(Buffer.from(await file.arrayBuffer()), {
              limitInputPixels: 40_000_000,
            })
              .rotate()
              .resize({
                width: 1400,
                height: 1400,
                fit: "inside",
                withoutEnlargement: true,
              })
              .webp({ quality: 82 })
              .toBuffer();
            if (image.length > 2000000)
              throw Error("Imagem muito grande após otimização.");
            upload.set(
              key,
              new Blob([new Uint8Array(image)], { type: "image/webp" }),
              key + ".webp",
            );
          }
        }
      } else body = await context.request.json();
    }
    let data: unknown;
    if (["quests", "save-quest", "submit", "revoke"].includes(action)) {
      const expected = action === "quests" ? "GET" : "POST";
      if (context.request.method !== expected)
        return new Response("", { status: 405 });
      let payload: Record<string, any> =
        body instanceof FormData
          ? JSON.parse(String(body.get("payload") || "{}"))
          : (body as Record<string, any>) || {};
      if (!payload || typeof payload !== "object" || Array.isArray(payload))
        return new Response("", { status: 400 });
      if (body instanceof FormData) {
        const key = action === "submit" ? "photo" : "image",
          file = body.get(key);
        if (file instanceof File && file.size) {
          const upload = new FormData();
          upload.set("file", file);
          upload.set("purpose", action === "submit" ? "manual" : "quest");
          const stored = await client.send<{ id: string }>("/files/upload", {
            method: "POST",
            body: upload,
          });
          payload = {
            ...payload,
            [action === "submit" ? "photo_file_id" : "image_file_id"]:
              stored.id,
          };
        }
      }
      data = await manualManagement(client, action, payload);
    } else {
      const expected = ["events", "archive", "admin", "stats"].includes(action)
        ? "GET"
        : "POST";
      if (context.request.method !== expected)
        return new Response("", { status: 405 });
      const payload =
        body instanceof FormData
          ? JSON.parse(String(body.get("payload") || "{}"))
          : body || {};
      if (!payload || typeof payload !== "object" || Array.isArray(payload))
        return new Response("", { status: 400 });
      data = await eventManagement(
        client,
        action,
        payload as Record<string, any>,
      );
    }
    return Response.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e: any) {
    return Response.json(
      {
        error:
          e?.response?.message || e?.message || "Não foi possível concluir.",
      },
      { status: e?.status >= 400 && e.status < 500 ? e.status : 400 },
    );
  }
};
