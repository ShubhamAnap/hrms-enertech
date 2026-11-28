import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

/** GET /api/submissions/:id — full submission with candidate, job, answers & email logs */
export async function GET(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const submission = await db.testSubmission.findUnique({
      where: { id },
      include: {
        candidate: true,
        application: {
          include: { job: { select: { id: true, title: true, department: true, location: true } } },
        },
        test: { select: { id: true, title: true, passingPercent: true, durationMinutes: true } },
        googleForm: { select: { id: true, name: true, formUrl: true } },
        answers: true,
      },
    });
    if (!submission) throw new ApiError(404, "Submission not found");
    return json(submission);
  });
}

/** PUT /api/submissions/:id — manual grading of descriptive answers & HR remarks */
export async function PUT(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const body = await readJson<Record<string, unknown>>(req);
    const existing = await db.testSubmission.findUnique({
      where: { id },
      include: { answers: true, test: true },
    });
    if (!existing) throw new ApiError(404, "Submission not found");

    const answerScores = (body.answerScores || {}) as Record<string, number>;
    for (const ans of existing.answers) {
      if (ans.id in answerScores) {
        const awarded = Math.min(ans.maxMarks, Math.max(0, Number(answerScores[ans.id]) || 0));
        await db.testAnswer.update({
          where: { id: ans.id },
          data: {
            marksAwarded: awarded,
            isCorrect: ans.maxMarks > 0 ? awarded >= ans.maxMarks : null,
          },
        });
      }
    }

    const refreshedAnswers = await db.testAnswer.findMany({ where: { submissionId: id } });
    const score = refreshedAnswers.reduce((s, a) => s + a.marksAwarded, 0);
    const maxScore = refreshedAnswers.reduce((s, a) => s + a.maxMarks, 0);
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : existing.percentage;
    const passingPercent = existing.test?.passingPercent ?? 60;
    const passed = typeof body.passed === "boolean" ? body.passed : percentage >= passingPercent;

    const updated = await db.testSubmission.update({
      where: { id },
      data: {
        score,
        maxScore,
        percentage,
        passed,
        needsManualReview: false,
        status: "Reviewed",
        hrRemarks: "hrRemarks" in body ? str(body.hrRemarks) : existing.hrRemarks,
        ...(typeof body.structuredFormJson === "string"
          ? { structuredFormJson: body.structuredFormJson }
          : {}),
      },
      include: {
        candidate: true,
        application: { include: { job: { select: { id: true, title: true, department: true, location: true } } } },
        test: { select: { id: true, title: true, passingPercent: true, durationMinutes: true } },
        googleForm: { select: { id: true, name: true, formUrl: true } },
        answers: true,
      },
    });
    return json(updated);
  });
}

/** DELETE /api/submissions/:id */
export async function DELETE(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    await db.testSubmission.delete({ where: { id } });
    return json({ ok: true });
  });
}
