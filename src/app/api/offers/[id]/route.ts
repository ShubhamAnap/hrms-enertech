import { db } from "@/lib/db";
import { ApiError, handle, json, requireAuth } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

/** GET /api/offers/:id — single offer letter with candidate & workspace letterhead */
export async function GET(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const [offer, company] = await Promise.all([
      db.offerLetter.findUnique({
        where: { id },
        include: {
          candidate: true,
          application: { include: { job: true } },
        },
      }),
      db.workspaceSetting.findUnique({
        where: { id: "default" },
        select: {
          id: true,
          companyName: true,
          tagline: true,
          website: true,
          hrEmail: true,
          recruitmentEmail: true,
          address: true,
          logoKey: true,
          signatoryName: true,
          signatoryTitle: true,
        },
      }),
    ]);
    if (!offer) throw new ApiError(404, "Offer letter not found");
    return json({ offer, company });
  });
}
