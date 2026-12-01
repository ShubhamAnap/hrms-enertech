import { db } from "@/lib/db";
import { ApiError, handle, json } from "@/lib/api";
import { syncInboxFromGmail } from "@/lib/gmail";
import { ensureSystemDefaults } from "@/lib/seed";

/** POST /api/cron/gmail-sync — optional scheduled trigger secured by webhook secret */
export async function POST(req: Request) {
  return handle(async () => {
    await ensureSystemDefaults();
    const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    const provided =
      req.headers.get("x-webhook-secret") ||
      new URL(req.url).searchParams.get("secret") ||
      "";
    if (!setting?.webhookSecret.trim() || provided !== setting.webhookSecret) {
      throw new ApiError(401, "Invalid secret");
    }
    const result = await syncInboxFromGmail(20);
    return json(result);
  });
}
