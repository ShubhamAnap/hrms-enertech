import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, str } from "@/lib/api";

type Params = { params: Promise<{ token: string }> };

/** GET /api/public/manual/:token — single-use HR Manual link metadata */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const ack = await db.hrManualAck.findUnique({
      where: { token },
      include: {
        candidate: { select: { id: true, name: true, email: true, appliedPosition: true } },
      },
    });
    if (!ack) throw new ApiError(404, "HR Manual link is invalid or expired");

    const company = await db.workspaceSetting.findUnique({
      where: { id: "default" },
      select: { companyName: true, website: true, hrManualName: true, hrManualKey: true },
    });

    if (ack.status === "Accepted" || ack.agreed) {
      return json({
        alreadyAccepted: true,
        acceptedAt: ack.acceptedAt,
        enteredEmail: ack.enteredEmail,
        candidate: ack.candidate,
        company: { companyName: company?.companyName || "Enertech", website: company?.website || "enertechups.com" },
      });
    }

    if (!company?.hrManualKey) {
      throw new ApiError(404, "HR Policy Manual PDF is currently unavailable. Please contact Enertech HR.");
    }

    return json({
      alreadyAccepted: false,
      token: ack.token,
      stageAtSend: ack.stageAtSend,
      candidate: ack.candidate,
      company: {
        companyName: company.companyName,
        website: company.website,
        hrManualName: company.hrManualName || "Enertech HR Policy Manual.pdf",
      },
    });
  });
}

/** POST /api/public/manual/:token — record email, verify last-page read, lock link after single submission */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const ack = await db.hrManualAck.findUnique({ where: { token } });
    if (!ack) throw new ApiError(404, "HR Manual link is invalid or expired");
    if (ack.status === "Accepted" || ack.agreed) {
      throw new ApiError(410, "This single-use HR Manual link has already been submitted.");
    }

    const body = await readJson<Record<string, unknown>>(req);
    const enteredEmail = str(body.enteredEmail).trim().toLowerCase();
    const totalPages = Math.max(1, Number(body.totalPages) || 1);
    const lastPageViewed = Math.max(0, Number(body.lastPageViewed) || 0);
    const agreed = body.agreed === true;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enteredEmail)) {
      throw new ApiError(400, "Please enter a valid email address before submitting.");
    }
    if (lastPageViewed < totalPages) {
      throw new ApiError(400, `Please read through to the last page (${totalPages}) before agreeing.`);
    }
    if (!agreed) {
      throw new ApiError(400, "You must tick 'I Agree' before submitting.");
    }

    const acceptedAt = new Date();
    const updated = await db.hrManualAck.updateMany({
      where: { id: ack.id, status: "Pending", agreed: false },
      data: {
        enteredEmail,
        agreed: true,
        totalPages,
        lastPageViewed,
        status: "Accepted",
        acceptedAt,
      },
    });

    if (!updated.count) throw new ApiError(410, "This single-use HR Manual link has already been submitted.");

    return json({
      ok: true,
      alreadyAccepted: true,
      acceptedAt,
      enteredEmail,
    });
  });
}
