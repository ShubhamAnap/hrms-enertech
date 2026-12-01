import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

/** POST /api/test-invites — create a unique built-in test link for Email or Walk-in Kiosk */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const candidateId = str(body.candidateId).trim();
    const testId = str(body.testId).trim();
    const applicationId = str(body.applicationId).trim() || null;
    const mode = str(body.mode, "EMAIL").toUpperCase() === "WALKIN" ? "WALKIN" : "EMAIL";

    if (!candidateId) throw new ApiError(400, "Candidate is required");
    if (!testId) throw new ApiError(400, "Aptitude test is required");

    const [candidate, test] = await Promise.all([
      db.candidate.findUnique({ where: { id: candidateId } }),
      db.aptitudeTest.findUnique({ where: { id: testId } }),
    ]);
    if (!candidate) throw new ApiError(404, "Candidate not found");
    if (!test?.active || test.purpose !== "APTITUDE_TEST") throw new ApiError(404, "Aptitude test not found");

    if (applicationId && !await db.application.count({ where: { id: applicationId, candidateId } })) {
      throw new ApiError(400, "Application must belong to this candidate");
    }

    const token = randomUUID().replace(/-/g, "").slice(0, 18);
    const submission = await db.testSubmission.create({
      data: {
        token,
        candidateId,
        applicationId,
        testId,
        source: "BUILTIN",
        mode,
        title: test.title,
        status: "Pending",
      },
    });

    // If applicationId provided and not already past Aptitude Test, move stage to Aptitude Test
    if (applicationId) {
      const app = await db.application.findUnique({ where: { id: applicationId } });
      if (app && (app.stage === "Applied" || app.stage === "Screening")) {
        await db.application.update({
          where: { id: app.id },
          data: {
            stage: "Aptitude Test",
            history: {
              create: { previousStage: app.stage, newStage: "Aptitude Test" },
            },
          },
        });
      }
    }

    return json({ ...submission, testPath: `/test/${token}` }, 201);
  });
}
