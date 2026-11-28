import { db } from "@/lib/db";
import { getPublicOrigin, handle, json, requireAuth } from "@/lib/api";
import { getGoogleOAuthConfig } from "@/lib/gmail";

/** GET /api/gmail/status — check Google OAuth configuration & connected Gmail account */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const origin = getPublicOrigin(req);
    const [oauth, account, recentLogs] = await Promise.all([
      getGoogleOAuthConfig(origin),
      db.gmailAccount.findFirst({
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          email: true,
          lastSyncAt: true,
          lastSyncCount: true,
          connectedAt: true,
        },
      }),
      db.emailLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { candidate: { select: { id: true, name: true } } },
      }),
    ]);
    return json({
      configured: oauth.configured,
      clientId: oauth.clientId,
      hasClientSecret: Boolean(oauth.clientSecret),
      redirectUri: oauth.redirectUri,
      connected: Boolean(account),
      account,
      recentLogs,
    });
  });
}

/** DELETE /api/gmail/status — disconnect Gmail account */
export async function DELETE(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    await db.gmailAccount.deleteMany({});
    return json({ ok: true });
  });
}
