import type { TestField } from "@/lib/test-fields";
import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";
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
    if (!submission?.test || submission.source !== "BUILTIN") throw new ApiError(404, "Test link is invalid or expired");

    const company = await db.workspaceSetting.findUnique({
      where: { id: "default" },
      select: { companyName: true, tagline: true, website: true },
    });

    return json({
      id: submission.id,
      token: submission.token,
      title: submission.title,
      purpose: submission.formType,
      showScore: submission.test?.showScore === true && submission.formType === "APTITUDE_TEST",
      deadlineAt: submission.deadlineAt,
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
        options: q.type === "FIELDS" ? (JSON.parse(q.optionsJson || "[]") as TestField[]).map(({id,label,type,required,options})=>({id,label,type,required,options})) : JSON.parse(q.optionsJson || "[]"),
        marks: q.marks,
      })),
    });
  });
}

export async function PATCH(_req: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const invite = await db.testSubmission.findUnique({ where: { token }, include: { test: true } });
    if (!invite?.test || invite.source !== "BUILTIN" || invite.formType !== "APTITUDE_TEST") throw new ApiError(404, "Assessment not found");
    if (invite.status !== "Pending") throw new ApiError(409, "Assessment already submitted");
    await db.testSubmission.updateMany({
      where: { id: invite.id, status: "Pending", deadlineAt: null },
      data: { deadlineAt: new Date(Date.now() + invite.test.durationMinutes * 60000) },
    });
    const current = await db.testSubmission.findUniqueOrThrow({ where: { id: invite.id }, select: { deadlineAt: true } });
    return json(current);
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
    if (!submission?.test || submission.source !== "BUILTIN") throw new ApiError(404, "Test link is invalid or expired");
    if (submission.status !== "Pending") {
      throw new ApiError(400, "This test has already been submitted.");
    }

    const body = await readJson<{ answers: Record<string, string | Record<string, unknown>> }>(req);
    if (!body?.answers || typeof body.answers !== "object" || Array.isArray(body.answers)) throw new ApiError(400, "Expected question answers");
    const answerMap = body.answers;
    const questions = submission.test.questions;
    const expired = !!submission.deadlineAt && submission.deadlineAt.getTime() <= Date.now();

    return db.$transaction(async (tx) => {
      const claimed = await tx.testSubmission.updateMany({ where: { id: submission.id, status: "Pending" }, data: { status: "Submitted" } });
      if (!claimed.count) throw new ApiError(409, "This response has already been received");

      let score = 0;
      let maxScore = 0;
      let needsManualReview = false;

      const answerRows = await Promise.all(questions.map(async (q) => {
        if (q.type === "FIELDS") {
          const fieldAnswers = answerMap[q.id] && typeof answerMap[q.id] === "object" ? answerMap[q.id] as Record<string, unknown> : {};
          const fields = JSON.parse(q.optionsJson || "[]") as TestField[];
          const savedFields: { id: string; label: string; type: string; value: string }[] = [];
          const fieldResults: boolean[] = [];
          for (const field of fields) {
            const raw = fieldAnswers[field.id] ?? "";
            if (typeof raw !== "string") throw new ApiError(400, "Invalid field value");
            let value = raw.trim();
            if (field.required && !expired && !value) throw new ApiError(400, field.label + " is required");
            if (value && ["MCQ", "DROPDOWN", "CHECKBOX"].includes(field.type)) {
              const choices = field.type === "CHECKBOX" ? value.split("\n") : [value];
              if (!choices.every((v) => field.options.includes(v))) throw new ApiError(400, "Invalid choice for " + field.label);
            }
            if (value && (field.type === "FILE" || field.type === "IMAGE")) {
              let upload;
              try { upload = JSON.parse(value); } catch { throw new ApiError(400, "Invalid file upload"); }
              const match = typeof upload?.data === "string" && /^data:([^;,]*);base64,([A-Za-z0-9+/]+={0,2})$/.exec(upload.data);
              if (!match || typeof upload.name !== "string") throw new ApiError(400, "Invalid file upload");
              if (field.type === "IMAGE" && !match[1].startsWith("image/")) throw new ApiError(400, field.label + " must be an image");
              if (match[2].length > 4 * Math.ceil(10 * 1024 * 1024 / 3)) throw new ApiError(400, "Uploads must be smaller than 10 MB");
              const buffer = Buffer.from(match[2], "base64");
              if (!buffer.length || buffer.length > 10 * 1024 * 1024 || buffer.toString("base64") !== match[2]) throw new ApiError(400, "Invalid file size or encoding");
              const storageKey = await getStorage().save("candidate-forms", upload.name, buffer, tx);
              value = JSON.stringify({ name: upload.name, storageKey });
            }
            if (submission.formType === "APTITUDE_TEST" && field.correctAnswer) {
              const normalize = (answer: string) => answer.split("\n").map((part) => part.trim().toLowerCase()).filter(Boolean).sort().join("\n");
              fieldResults.push(normalize(value) === normalize(field.correctAnswer));
            } else if (submission.formType === "APTITUDE_TEST") {
              needsManualReview = true;
            }
            savedFields.push({ id: field.id, label: field.label, type: field.type, value });
          }
          const gradeable = fieldResults.length > 0 && submission.formType === "APTITUDE_TEST";
          const isCorrect = gradeable ? fieldResults.every(Boolean) : null;
          const maxMarks = submission.formType === "APTITUDE_TEST" ? q.marks : 0;
          const marksAwarded = isCorrect ? q.marks : 0;
          maxScore += maxMarks;
          score += marksAwarded;
          return { questionId: q.id, questionText: q.question, questionType: q.type, answerText: JSON.stringify(savedFields), correctOption: "", isCorrect, marksAwarded, maxMarks };
        }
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
      }));

      const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
      const passingPercent = submission.test?.passingPercent ?? 60;
      const passed = percentage >= passingPercent;

      const updated = await tx.testSubmission.update({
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

      await tx.candidate.update({
        where: { id: submission.candidateId },
        data: {
          ...(submission.formType === "INFO_FORM" ? { introStatus: "Submitted", infoFormSubmittedAt: new Date() } : { testStatus: "Submitted", assignedTestName: submission.title }),
        },
      });

      const showScore = submission.test?.showScore === true && submission.formType === "APTITUDE_TEST";
      return json({
        ok: true,
        submissionId: updated.id,
        ...(showScore ? { score: updated.score, maxScore: updated.maxScore, percentage: updated.percentage } : {}),
        showScore,
        breakdown: showScore && updated.maxScore > 0
          ? answerRows.map((a) => ({
              question: a.questionText,
              isCorrect: a.isCorrect,
              marksAwarded: a.marksAwarded,
              maxMarks: a.maxMarks,
            }))
          : [],
      });
    }, { timeout: 30000 });
  });
}
