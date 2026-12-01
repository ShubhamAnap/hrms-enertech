import { randomUUID } from "node:crypto";
import { isSecureRequest } from "@/lib/auth";
import { getPublicOrigin, handle, requireAuth } from "@/lib/api";
import { buildGmailAuthUrl } from "@/lib/gmail";

/** GET /api/gmail/auth — initiate Google OAuth2 flow for Gmail */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await requireAuth(req);
    const origin = getPublicOrigin(req);
    const url = new URL(await buildGmailAuthUrl(origin));
    const state = randomUUID();
    url.searchParams.set("state", state);
    const cookie = "gmail_oauth_state=" + user.id + "." + state + "; Path=/api/gmail/callback; Max-Age=600; HttpOnly; SameSite=Lax";
    return new Response(null, { status: 302, headers: { Location: url.href, "Set-Cookie": cookie + (isSecureRequest(req) ? "; Secure" : "") } });
  });
}
