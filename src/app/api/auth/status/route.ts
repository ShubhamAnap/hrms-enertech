import { db } from "@/lib/db";
import { handle, json } from "@/lib/api";

export async function GET() {
  return handle(async () => {
    const users = await db.user.count();
    const firstRun = users === 0;
    const allowSignup = firstRun || process.env.ALLOW_SIGNUP === "true";
    return json({ users, firstRun, allowSignup });
  });
}
