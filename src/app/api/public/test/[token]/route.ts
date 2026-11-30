import { db } from "@/lib/db";
import { ApiError, handle, json, readJson } from "@/lib/api";

type Params = { params: Promise<{ token: string }> };

/** GET /api/public/test/:token — load candidate test questions (without exposing correctOption) */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const submission = await db.testSubmission.findUnique({
      where: { token },
      include: {
        candidate: { select: { id: true, name: true, email: true, phone: true } },
        application: { include: { job: { select: { id: true, title: true, department: true } } } },
        test: {
          include: {
            questions: { orderBy: { orderIndex: "asc" } },
          },
        },
      },
    });
    if (!submission) throw new ApiError(404, "Test link is invalid or expired");

    const company = await db.workspaceSetting.findUnique({
      where: { id: "default" },
      select: { companyName: true, tagline: true, website: true },
    });

    return json({
      id: submission.id,
      token: submission.token,
      title: submission.title,
      mode: submission.mode,
      status: submission.status,
      submittedAt: submission.submittedAt,
      candidate: submission.candidate,
      job: submission.application?.job ?? null,
      company,
      durationMinutes: submission.test?.durationMinutes ?? 30,
      description: submission.test?.description ?? "",
      questions: (submission.test?.questions ?? []).map((q) => ({
        id: q.id,
        orderIndex: q.orderIndex,
        question: q.question,
        type: q.type,
        options: JSON.parse(q.optionsJson || "[]") as string[],
        marks: q.marks,
      })),
    });
  });
}

/** POST /api/public/test/:token — candidate submits answers; auto-grades MCQs & flags TEXT */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const submission = await db.testSubmission.findUnique({
      where: { token },
      include: {
        test: { include: { questions: { orderBy: { orderIndex: "asc" } } } },
      },
    });
    if (!submission) throw new ApiError(404, "Test link is invalid or expired");
    if (submission.status !== "Pending") {
      throw new ApiError(400, "This test has already been submitted.");
    }

    const body = await readJson<{ answers: Record<string, string> }>(req);
    const answerMap = body.answers || {};
    const questions = submission.test?.questions ?? [];

    let score = 0;
    let maxScore = 0;
    let needsManualReview = false;

    const answerRows = questions.map((q) => {
      const userAnswer = String(answerMap[q.id] ?? "").trim();
      maxScore += q.marks;
      if (q.type === "MCQ") {
        const isCorrect =
          userAnswer.length > 0 &&
          userAnswer.toLowerCase() === q.correctOption.trim().toLowerCase();
        const marksAwarded = isCorrect ? q.marks : 0;
        score += marksAwarded;
        return {
          questionId: q.id,
          questionText: q.question,
          questionType: q.type,
          answerText: userAnswer,
          correctOption: q.correctOption,
          isCorrect,
          marksAwarded,
          maxMarks: q.marks,
        };
      } else {
        needsManualReview = true;
        return {
          questionId: q.id,
          questionText: q.question,
          questionType: q.type,
          answerText: userAnswer,
          correctOption: "",
          isCorrect: null,
          marksAwarded: 0,
          maxMarks: q.marks,
        };
      }
    });

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passingPercent = submission.test?.passingPercent ?? 60;
    const passed = percentage >= passingPercent;

    await db.testAnswer.deleteMany({ where: { submissionId: submission.id } });
    const updated = await db.testSubmission.update({
      where: { id: submission.id },
      data: {
        status: "Submitted",
        score,
        maxScore,
        percentage,
        passed,
        needsManualReview,
        submittedAt: new Date(),
        rawAnswersJson: JSON.stringify(answerRows),
        answers: { create: answerRows },
      },
    });

    await db.candidate.update({
      where: { id: submission.candidateId },
      data: {
        testStatus: "Submitted",
        assignedTestName: submission.title,
      },
    });

    return json({
      ok: true,
      submissionId: updated.id,
      score: updated.score,
      maxScore: updated.maxScore,
      percentage: updated.percentage,
    });
  });
}
