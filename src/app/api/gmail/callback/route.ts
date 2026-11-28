import { getPublicOrigin } from "@/lib/api";
import { exchangeCodeForTokens } from "@/lib/gmail";

/** GET /api/gmail/callback — handles Google OAuth2 redirect */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const origin = getPublicOrigin(req);

  if (error || !code) {
    return Response.redirect(`${origin}/?gmail_error=${encodeURIComponent(error || "Missing authorization code")}`, 302);
  }

  try {
    const account = await exchangeCodeForTokens(code, origin);
    return Response.redirect(`${origin}/?gmail_connected=${encodeURIComponent(account.email)}`, 302);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gmail connection failed";
    return Response.redirect(`${origin}/?gmail_error=${encodeURIComponent(msg)}`, 302);
  }
}
