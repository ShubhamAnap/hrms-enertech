import { handle, json, requireAuth } from "@/lib/api";
import { syncInboxFromGmail } from "@/lib/gmail";

/** POST /api/gmail/sync — fetch incoming resume/application emails from connected Gmail */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const result = await syncInboxFromGmail(20);
    return json(result);
  });
}
