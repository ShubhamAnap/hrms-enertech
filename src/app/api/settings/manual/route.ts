import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { getAuthUser } from "@/lib/auth";
import { ApiError, handle, json, requireAuth } from "@/lib/api";
import { ensureSystemDefaults } from "@/lib/seed";

const MAX_MANUAL_SIZE = 25 * 1024 * 1024;

/** GET /api/settings/manual — stream uploaded HR Manual PDF (authenticated HR OR valid single-use pending token) */
export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url);
    const token = url.searchParams.get("token")?.trim() || "";

    if (token) {
      const ack = await db.hrManualAck.findUnique({ where: { token } });
      if (!ack) throw new ApiError(404, "Manual link is invalid or expired");
      if (ack.status === "Accepted") {
        throw new ApiError(410, "This single-use HR Manual link has already been submitted.");
      }
    } else {
      const user = await getAuthUser(req);
      if (!user) throw new ApiError(401, "Unauthorized");
    }

    const setting = await db.workspaceSetting.findUnique({
      where: { id: "default" },
      select: { hrManualKey: true, hrManualName: true },
    });
    if (!setting?.hrManualKey) {
      throw new ApiError(404, "No HR Policy Manual PDF has been uploaded yet.");
    }

    const data = await getStorage().read(setting.hrManualKey);
    if (!data) throw new ApiError(404, "HR Manual file missing from storage");

    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${setting.hrManualName || "Enertech-HR-Manual.pdf"}"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}

/** POST /api/settings/manual — one-time upload (or replace) official Enertech HR Manual PDF */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    await ensureSystemDefaults();

    const form = await req.formData().catch(() => null);
    if (!form) throw new ApiError(400, "Expected multipart/form-data");
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "HR Manual PDF file is required");
    if (file.size === 0 || file.size > MAX_MANUAL_SIZE) {
      throw new ApiError(400, "HR Manual PDF must be between 1 byte and 25 MB");
    }
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      throw new ApiError(400, "Please upload a PDF (.pdf) file so candidates can read page-by-page.");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const key = await getStorage().save("manuals", file.name, buffer);

    const existing = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    if (existing?.hrManualKey && existing.hrManualKey !== key) {
      await getStorage().delete(existing.hrManualKey).catch(() => {});
    }

    const updated = await db.workspaceSetting.update({
      where: { id: "default" },
      data: { hrManualKey: key, hrManualName: file.name },
      select: { hrManualKey: true, hrManualName: true },
    });

    return json(updated, 201);
  });
}

/** DELETE /api/settings/manual — remove uploaded HR Manual */
export async function DELETE(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const existing = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    if (existing?.hrManualKey) {
      await getStorage().delete(existing.hrManualKey).catch(() => {});
    }
    await db.workspaceSetting.update({
      where: { id: "default" },
      data: { hrManualKey: "", hrManualName: "" },
    });
    return json({ ok: true });
  });
}
