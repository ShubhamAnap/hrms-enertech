import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";
import { ensureSystemDefaults } from "@/lib/seed";

/** GET /api/email-templates */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    await ensureSystemDefaults();
    const templates = await db.emailTemplate.findMany({ orderBy: { createdAt: "asc" } });
    return json(templates);
  });
}

/** POST /api/email-templates */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const name = str(body.name).trim();
    const subject = str(body.subject).trim();
    const bodyText = str(body.body).trim();
    if (!name || !subject || !bodyText) {
      throw new ApiError(400, "Name, subject, and body are required");
    }
    const slug =
      str(body.slug).trim() ||
      name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);

    const tpl = await db.emailTemplate.create({
      data: {
        slug,
        name,
        category: str(body.category, "General"),
        subject,
        body: bodyText,
      },
    });
    return json(tpl, 201);
  });
}

/** PUT /api/email-templates */
export async function PUT(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const id = str(body.id).trim();
    if (!id) throw new ApiError(400, "Template ID is required");

    const data: Record<string, string> = {};
    for (const k of ["name", "category", "subject", "body"] as const) {
      if (k in body) data[k] = str(body[k]);
    }
    const updated = await db.emailTemplate.update({ where: { id }, data });
    return json(updated);
  });
}

/** DELETE /api/email-templates?id=... */
export async function DELETE(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!id) throw new ApiError(400, "Template ID is required");
    await db.emailTemplate.delete({ where: { id } });
    return json({ ok: true });
  });
}
