import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, str } from "@/lib/api";
import { ensureSystemDefaults } from "@/lib/seed";

type IncomingAnswer = {
  question: string;
  answer: string;
  correctAnswer?: string;
  marks?: number;
};

/**
 * POST /api/webhooks/google-form
 * Receives real-time Google Form submissions (Intro + PDF Resume OR Role Aptitude Test).
 * Secured via `x-webhook-secret` header or `?secret=` query param.
 */
export async function POST(req: Request) {
  return handle(async () => {
    await ensureSystemDefaults();
    const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    const providedSecret =
      req.headers.get("x-webhook-secret") ||
      new URL(req.url).searchParams.get("secret") ||
      "";

    if (!setting || providedSecret !== setting.webhookSecret) {
      throw new ApiError(401, "Invalid webhook secret");
    }

    const body = await readJson<Record<string, unknown>>(req);
    const rawType = str(body.formType, "APTITUDE_TEST").toUpperCase();
    const formType = rawType === "INTRO" || rawType === "INFO_FORM" ? "INFO_FORM" : "APTITUDE_TEST";
    const formTitle = str(
      body.formTitle,
      formType === "INFO_FORM" ? "Candidate Intro + PDF Resume Form" : "Aptitude Test Submission"
    ).trim();
    const candidateEmail = str(body.candidateEmail).trim().toLowerCase();
    const candidateName = str(body.candidateName).trim();
    const candidatePhone = str(body.candidatePhone).trim();
    const googleFormId = str(body.googleFormId).trim() || null;
    const rawAnswers = Array.isArray(body.answers) ? (body.answers as IncomingAnswer[]) : [];

    // Extract Google Drive PDF resume URL if submitted in payload or any answer
    let externalResumeUrl = str(body.resumeUrl).trim();
    if (!externalResumeUrl) {
      const driveHit = rawAnswers.find(
        (a) =>
          /drive\.google\.com/i.test(String(a.answer || "")) ||
          (/resume|cv|pdf/i.test(String(a.question || "")) && /^https?:\/\//i.test(String(a.answer || "")))
      );
      if (driveHit) externalResumeUrl = String(driveHit.answer).trim();
    }

    if (!candidateEmail && !candidateName && !candidatePhone) {
      throw new ApiError(400, "Candidate email, name, or phone is required in Google Form payload");
    }

    let candidate = candidateEmail
      ? await db.candidate.findFirst({ where: { email: candidateEmail } })
      : null;

    if (!candidate && candidatePhone) {
      candidate = await db.candidate.findFirst({ where: { phone: candidatePhone } });
    }

    if (!candidate) {
      candidate = await db.candidate.create({
        data: {
          name: candidateName || candidateEmail.split("@")[0] || "Google Form Candidate",
          email: candidateEmail,
          phone: candidatePhone,
          externalResumeUrl,
          source: "GoogleForm",
          approvalStatus: "Approved",
        },
      });
    }

    const findVal = (keywords: string[]) => {
      const hit = rawAnswers.find((a) =>
        keywords.some((k) => String(a.question || "").toLowerCase().includes(k))
      );
      return hit?.answer ? String(hit.answer).trim() : "";
    };

    if (formType === "INFO_FORM") {
      await db.candidate.update({
        where: { id: candidate.id },
        data: {
          name: candidateName || findVal(["full name", "name"]) || candidate.name,
          phone: candidatePhone || findVal(["phone", "mobile", "whatsapp"]) || candidate.phone,
          qualification: findVal(["qualification", "degree", "education"]) || candidate.qualification,
          experience: findVal(["experience"]) || candidate.experience,
          currentCompany: findVal(["current company", "employer", "organization"]) || candidate.currentCompany,
          currentCtc: findVal(["current ctc", "current salary", "present ctc"]) || candidate.currentCtc,
          expectedCtc: findVal(["expected ctc", "expected salary"]) || candidate.expectedCtc,
          noticePeriod: findVal(["notice"]) || candidate.noticePeriod,
          location: findVal(["location", "city"]) || candidate.location,
          address: findVal(["address"]) || candidate.address,
          skills: findVal(["skill"]) || candidate.skills,
          dob: findVal(["birth", "dob"]) || candidate.dob,
          externalResumeUrl: externalResumeUrl || candidate.externalResumeUrl,
          introStatus: "Submitted",
          infoFormSubmittedAt: new Date(),
        },
      });
    } else {
      await db.candidate.update({
        where: { id: candidate.id },
        data: {
          testStatus: "Submitted",
          assignedTestName: formTitle,
          ...(externalResumeUrl ? { externalResumeUrl } : {}),
        },
      });
    }

    let score = typeof body.score === "number" ? body.score : 0;
    let maxScore = typeof body.maxScore === "number" ? body.maxScore : 0;

    const answerRows = rawAnswers.map((a) => {
      const marks = typeof a.marks === "number" ? a.marks : formType === "INFO_FORM" ? 0 : 1;
      const correctAnswer = str(a.correctAnswer).trim();
      const ans = str(a.answer).trim();
      let isCorrect: boolean | null = null;
      let marksAwarded = 0;
      if (correctAnswer) {
        isCorrect = ans.toLowerCase() === correctAnswer.toLowerCase();
        marksAwarded = isCorrect ? marks : 0;
      }
      return {
        questionText: str(a.question, "Field"),
        questionType: correctAnswer ? "MCQ" : "TEXT",
        answerText: ans,
        correctOption: correctAnswer,
        isCorrect,
        marksAwarded,
        maxMarks: marks,
      };
    });

    if (formType === "APTITUDE_TEST" && maxScore === 0 && answerRows.length > 0) {
      maxScore = answerRows.reduce((s, r) => s + r.maxMarks, 0);
      score = answerRows.reduce((s, r) => s + r.marksAwarded, 0);
    }
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

    const latestApp = await db.application.findFirst({
      where: { candidateId: candidate.id },
      orderBy: { appliedAt: "desc" },
    });

    const submission = await db.testSubmission.create({
      data: {
        token: `gf-${randomUUID()}`,
        candidateId: candidate.id,
        applicationId: latestApp?.id ?? null,
        googleFormId,
        formType,
        source: "GOOGLE_FORM",
        mode: "EMAIL",
        title: formTitle,
        externalResumeUrl,
        status: "Submitted",
        score,
        maxScore,
        percentage,
        passed: formType === "APTITUDE_TEST" && maxScore > 0 ? percentage >= 60 : false,
        needsManualReview: formType === "APTITUDE_TEST" && answerRows.some((r) => r.isCorrect === null),
        rawAnswersJson: JSON.stringify(rawAnswers),
        submittedAt: new Date(),
        answers: { create: answerRows },
      },
    });

    return json({ ok: true, candidateId: candidate.id, submissionId: submission.id, formType }, 201);
  });
}
