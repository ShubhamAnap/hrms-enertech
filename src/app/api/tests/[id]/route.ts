import { prepareQuestions } from "@/lib/test-questions";
import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };


/** GET /api/tests/:id — single test with ordered questions */
export async function GET(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const test = await db.aptitudeTest.findUnique({
      where: { id },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        _count: { select: { submissions: true } },
      },
    });
    if (!test) throw new ApiError(404, "Test not found");
    return json(test);
  });
}

/** PUT /api/tests/:id — update test & replace questions */
export async function PUT(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const body = await readJson<Record<string, unknown>>(req);
    const existing = await db.aptitudeTest.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Test not found");

    const title = "title" in body ? str(body.title).trim() : existing.title;
    if (!title) throw new ApiError(400, "Test title is required");

    const questions = "questions" in body ? prepareQuestions(body.questions) : null;


    const updated = await db.aptitudeTest.update({
      where: { id },
      data: {
        title,
        purpose: body.purpose === "INFO_FORM" || body.purpose === "APTITUDE_TEST" ? body.purpose : existing.purpose,
        showScore: typeof body.showScore === "boolean" ? body.showScore : existing.showScore,
        roleTag: "roleTag" in body ? str(body.roleTag) : existing.roleTag,
        description: "description" in body ? str(body.description) : existing.description,
        durationMinutes: "durationMinutes" in body ? Math.max(5, Number(body.durationMinutes) || 30) : existing.durationMinutes,
        passingPercent: "passingPercent" in body ? Math.min(100, Math.max(1, Number(body.passingPercent) || 60)) : existing.passingPercent,
        active: typeof body.active === "boolean" ? body.active : existing.active,
        ...(questions
          ? {
              questions: {
                deleteMany: {},
                create: questions,
              },
            }
          : {}),
      },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        _count: { select: { submissions: true } },
      },
    });
    return json(updated);
  });
}

/** DELETE /api/tests/:id */
export async function DELETE(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    await db.aptitudeTest.delete({ where: { id } });
    return json({ ok: true });
  });
}
