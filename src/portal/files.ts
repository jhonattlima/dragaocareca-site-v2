import type { APIContext } from "astro";
import { contextSession, portalClient } from "./server.ts";
export async function memberFile(
  context: Pick<APIContext, "request" | "cookies">,
  fileId: string,
) {
  const { profile } = await contextSession(context),
    client = portalClient(context.request);
  if (!profile || !client) return new Response("", { status: 401 });
  try {
    const image = await client.file(fileId);
    return new Response(image.body, {
      headers: {
        "Content-Type": image.headers.get("content-type") || "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch {
    return new Response("", { status: 404 });
  }
}
