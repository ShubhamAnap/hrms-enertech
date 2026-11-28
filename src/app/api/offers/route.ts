import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

/** GET /api/offers — list generated offer/joining letters */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const candidateId = new URL(req.url).searchParams.get("candidateId");
    const offers = await db.offerLetter.findMany({
      where: candidateId ? { candidateId } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        candidate: { select: { id: true, name: true, email: true, phone: true, address: true } },
        application: { include: { job: { select: { id: true, title: true } } } },
      },
    });
    return json(offers);
  });
}

/** POST /api/offers — create a joining/offer letter */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const candidateId = str(body.candidateId).trim();
    const designation = str(body.designation).trim();
    const joiningDate = str(body.joiningDate).trim();
    if (!candidateId || !designation || !joiningDate) {
      throw new ApiError(400, "Candidate, designation, and joining date are required");
    }

    const offer = await db.offerLetter.create({
      data: {
        candidateId,
        applicationId: str(body.applicationId).trim() || null,
        designation,
        department: str(body.department),
        workLocation: str(body.workLocation),
        joiningDate,
        reportingManager: str(body.reportingManager),
        probationMonths: Math.max(0, Number(body.probationMonths) || 6),
        ctc: str(body.ctc),
        salaryBreakupJson: typeof body.salaryBreakup === "object" && body.salaryBreakup
          ? JSON.stringify(body.salaryBreakup)
          : str(body.salaryBreakupJson, "{}"),
        acceptanceDeadline: str(body.acceptanceDeadline),
        customTerms: str(body.customTerms),
        status: "Draft",
      },
      include: {
        candidate: { select: { id: true, name: true, email: true, phone: true, address: true } },
      },
    });
    return json(offer, 201);
  });
}

/** PUT /api/offers — update offer letter */
export async function PUT(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const id = str(body.id).trim();
    if (!id) throw new ApiError(400, "Offer ID is required");

    const data: Record<string, unknown> = {};
    for (const k of [
      "designation",
      "department",
      "workLocation",
      "joiningDate",
      "reportingManager",
      "ctc",
      "salaryBreakupJson",
      "acceptanceDeadline",
      "customTerms",
      "status",
    ] as const) {
      if (k in body) data[k] = str(body[k]);
    }
    if ("probationMonths" in body) data.probationMonths = Math.max(0, Number(body.probationMonths) || 0);

    const updated = await db.offerLetter.update({
      where: { id },
      data,
      include: {
        candidate: { select: { id: true, name: true, email: true, phone: true, address: true } },
      },
    });
    return json(updated);
  });
}

/** DELETE /api/offers?id=... */
export async function DELETE(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!id) throw new ApiError(400, "Offer ID is required");
    await db.offerLetter.delete({ where: { id } });
    return json({ ok: true });
  });
}
