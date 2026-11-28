import { getPublicOrigin, handle, requireAuth } from "@/lib/api";
import { buildGmailAuthUrl } from "@/lib/gmail";

/** GET /api/gmail/auth — initiate Google OAuth2 flow for Gmail */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const origin = getPublicOrigin(req);
    const url = await buildGmailAuthUrl(origin);
    return Response.redirect(url, 302);
  });
}
