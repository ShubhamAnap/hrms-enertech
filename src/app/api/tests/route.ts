import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

type QuestionInput = {
  question: string;
  type: "MCQ" | "TEXT";
  options?: string[];
  correctOption?: string;
  marks?: number;
};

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

    const questions = Array.isArray(body.questions) ? (body.questions as QuestionInput[]) : [];
    const durationMinutes = Math.max(5, Number(body.durationMinutes) || 30);
    const passingPercent = Math.min(100, Math.max(1, Number(body.passingPercent) || 60));

    const test = await db.aptitudeTest.create({
      data: {
        title,
        roleTag: str(body.roleTag),
        description: str(body.description),
        durationMinutes,
        passingPercent,
        active: typeof body.active === "boolean" ? body.active : true,
        questions: {
          create: questions
            .filter((q) => q.question && q.question.trim())
            .map((q, idx) => ({
              orderIndex: idx,
              question: q.question.trim(),
              type: q.type === "TEXT" ? "TEXT" : "MCQ",
              optionsJson: JSON.stringify(Array.isArray(q.options) ? q.options.filter(Boolean) : []),
              correctOption: str(q.correctOption).trim(),
              marks: Math.max(1, Number(q.marks) || 1),
            })),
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
