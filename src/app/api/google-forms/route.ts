import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

/** GET /api/google-forms — list configured Google Forms */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const forms = await db.googleFormConfig.findMany({ orderBy: { createdAt: "desc" } });
    return json(forms);
  });
}

/** POST /api/google-forms — create a Google Form mapping */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const name = str(body.name).trim();
    const formUrl = str(body.formUrl).trim();
    if (!name) throw new ApiError(400, "Form name is required");
    if (!formUrl) throw new ApiError(400, "Google Form URL is required");

    const form = await db.googleFormConfig.create({
      data: {
        name,
        purpose: str(body.purpose, "APTITUDE_TEST"),
        roleTag: str(body.roleTag),
        formUrl,
        description: str(body.description),
        active: typeof body.active === "boolean" ? body.active : true,
      },
    });
    return json(form, 201);
  });
}

/** PUT /api/google-forms — update an existing Google Form link/metadata */
export async function PUT(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const id = str(body.id).trim();
    if (!id) throw new ApiError(400, "Form ID is required");

    const data: Record<string, unknown> = {};
    for (const key of ["name", "purpose", "roleTag", "formUrl", "description"] as const) {
      if (key in body) data[key] = str(body[key]);
    }
    if ("active" in body && typeof body.active === "boolean") data.active = body.active;

    const updated = await db.googleFormConfig.update({ where: { id }, data });
    return json(updated);
  });
}

/** DELETE /api/google-forms?id=... */
export async function DELETE(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!id) throw new ApiError(400, "Form ID is required");
    await db.googleFormConfig.delete({ where: { id } });
    return json({ ok: true });
  });
}
