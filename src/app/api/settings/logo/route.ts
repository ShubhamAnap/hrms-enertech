import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { ApiError, handle, json, requireAuth } from "@/lib/api";
import { ensureSystemDefaults } from "@/lib/seed";
import { promises as fs } from "fs";
import path from "path";

const ALLOWED_EXT = [".png", ".jpg", ".jpeg", ".svg", ".webp"];
const MAX_LOGO_SIZE = 5 * 1024 * 1024;

/** GET /api/settings/logo — public logo endpoint (returns uploaded Enertech logo or fallback SVG) */
export async function GET() {
  try {
    const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    if (setting?.logoKey) {
      const data = await getStorage().read(setting.logoKey);
      if (data) {
        const ext = setting.logoKey.toLowerCase().split(".").pop() || "png";
        const mime: Record<string, string> = {
          png: "image/png",
          jpg: "image/jpeg",
          jpeg: "image/jpeg",
          svg: "image/svg+xml",
          webp: "image/webp",
        };
        return new Response(new Uint8Array(data), {
          headers: {
            "Content-Type": mime[ext] || "image/png",
            "Cache-Control": "no-cache",
          },
        });
      }
    }
    const fallback = await fs.readFile(path.join(process.cwd(), "public", "enertech-logo.svg"));
    return new Response(new Uint8Array(fallback), {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

/** POST /api/settings/logo — upload official Enertech logo */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    await ensureSystemDefaults();

    const form = await req.formData().catch(() => null);
    if (!form) throw new ApiError(400, "Expected multipart/form-data");
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "Logo image file is required");
    if (file.size === 0 || file.size > MAX_LOGO_SIZE) {
      throw new ApiError(400, "Logo must be between 1 byte and 5 MB");
    }

    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
    if (!ALLOWED_EXT.includes(ext)) {
      throw new ApiError(400, "Unsupported image format. Allowed: PNG, JPG, SVG, WEBP");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const key = await getStorage().save("branding", file.name, buffer);

    const existing = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    if (existing?.logoKey && existing.logoKey !== key) {
      await getStorage().delete(existing.logoKey).catch(() => {});
    }

    const updated = await db.workspaceSetting.update({
      where: { id: "default" },
      data: { logoKey: key },
    });
    return json({ logoKey: updated.logoKey, url: `/api/settings/logo?v=${Date.now()}` }, 201);
  });
}

/** DELETE /api/settings/logo — revert to default Enertech emblem */
export async function DELETE(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const existing = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    if (existing?.logoKey) {
      await getStorage().delete(existing.logoKey).catch(() => {});
    }
    await db.workspaceSetting.update({
      where: { id: "default" },
      data: { logoKey: "" },
    });
    return json({ ok: true });
  });
}
