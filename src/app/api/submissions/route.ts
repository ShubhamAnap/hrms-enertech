import { db } from "@/lib/db";
import { handle, json, requireAuth } from "@/lib/api";

/** GET /api/submissions — list all test & Google Form submissions */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const submissions = await db.testSubmission.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
      include: {
        candidate: { select: { id: true, name: true, email: true, phone: true } },
        application: {
          select: {
            id: true,
            stage: true,
            job: { select: { id: true, title: true, department: true } },
          },
        },
        test: { select: { id: true, title: true, passingPercent: true } },
        googleForm: { select: { id: true, name: true, formUrl: true } },
        answers: true,
      },
    });
    return json(submissions);
  });
}
