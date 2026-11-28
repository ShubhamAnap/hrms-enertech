import { db } from "@/lib/db";
import { json } from "@/lib/api";

/** GET /api/health — Coolify / Docker healthcheck */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return json({ ok: true, service: "enertech-hr-os", database: "connected" });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Database unavailable" },
      { status: 503 }
    );
  }
}
