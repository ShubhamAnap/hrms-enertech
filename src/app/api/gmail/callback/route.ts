import { getAuthUser } from "@/lib/auth";
import { getPublicOrigin } from "@/lib/api";
import { exchangeCodeForTokens } from "@/lib/gmail";

/** GET /api/gmail/callback — handles Google OAuth2 redirect */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const origin = getPublicOrigin(req);

  const user = await getAuthUser(req);
  const state = url.searchParams.get("state");
  const cookie = req.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith("gmail_oauth_state="));
  if (!user || !state || cookie !== "gmail_oauth_state=" + user.id + "." + state) {
    return Response.json({ error: "Start the Gmail connection again from Settings" }, { status: 403 });
  }
  function finish(location: string) {
    return new Response(null, { status: 302, headers: { Location: location, "Set-Cookie": "gmail_oauth_state=; Path=/api/gmail/callback; Max-Age=0; HttpOnly; SameSite=Lax" } });
  }
  if (error || !code) {
    return finish(`${origin}/?gmail_error=${encodeURIComponent(error || "Missing authorization code")}`);
  }

  try {
    const account = await exchangeCodeForTokens(code, origin);
    return finish(`${origin}/?gmail_connected=${encodeURIComponent(account.email)}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gmail connection failed";
    return finish(`${origin}/?gmail_error=${encodeURIComponent(msg)}`);
  }
}
