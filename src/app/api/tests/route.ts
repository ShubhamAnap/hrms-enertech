import { prepareQuestions } from "@/lib/test-questions";
import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";


/** GET /api/tests — list role-based aptitude tests with question counts */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const tests = await db.aptitudeTest.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        _count: { select: { submissions: true } },
      },
    });
    return json(tests);
  });
}

/** POST /api/tests — create role-based aptitude test with MCQ & descriptive questions */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const title = str(body.title).trim();
    if (!title) throw new ApiError(400, "Test title is required");

    const questions = prepareQuestions(body.questions);
    const durationMinutes = Math.max(5, Number(body.durationMinutes) || 30);
    const passingPercent = Math.min(100, Math.max(1, Number(body.passingPercent) || 60));

    const test = await db.aptitudeTest.create({
      data: {
        title,
        purpose: body.purpose === "INFO_FORM" ? "INFO_FORM" : "APTITUDE_TEST",
        showScore: body.showScore === true && body.purpose !== "INFO_FORM",
        roleTag: str(body.roleTag),
        description: str(body.description),
        durationMinutes,
        passingPercent,
        active: typeof body.active === "boolean" ? body.active : true,
        questions: {
          create: questions,
        },
      },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        _count: { select: { submissions: true } },
      },
    });
    return json(test, 201);
  });
}
