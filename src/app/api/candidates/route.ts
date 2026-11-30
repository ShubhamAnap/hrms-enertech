import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

/** GET /api/candidates — list candidates with application & submission counts */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const candidates = await db.candidate.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q } },
              { email: { contains: q } },
              { phone: { contains: q } },
              { skills: { contains: q } },
              { location: { contains: q } },
              { tags: { contains: q } },
              { appliedPosition: { contains: q } },
              { currentCompany: { contains: q } },
              { source: { contains: q } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        applications: {
          orderBy: { appliedAt: "desc" },
          take: 1,
          include: { job: { select: { id: true, title: true } } },
        },
        _count: { select: { applications: true, testSubmissions: true, offerLetters: true } },
      },
    });
    return json(candidates);
  });
}

/** POST /api/candidates — create candidate */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const name = str(body.name).trim();
    if (!name) throw new ApiError(400, "Candidate name is required");
    const email = str(body.email).trim();
    if (email) {
      const dup = await db.candidate.findFirst({ where: { email } });
      if (dup) throw new ApiError(409, "A candidate with this email already exists");
    }
    const candidate = await db.candidate.create({
      data: {
        name,
        email,
        phone: str(body.phone),
        dob: str(body.dob),
        address: str(body.address),
        qualification: str(body.qualification),
        currentCompany: str(body.currentCompany),
        currentCtc: str(body.currentCtc),
        expectedCtc: str(body.expectedCtc),
        resume: str(body.resume),
        resumeName: str(body.resumeName),
        skills: str(body.skills),
        experience: str(body.experience),
        education: str(body.education),
        location: str(body.location),
        salary: str(body.salary),
        noticePeriod: str(body.noticePeriod),
        notes: str(body.notes),
        tags: str(body.tags),
        appliedPosition: str(body.appliedPosition),
        source: str(body.source, "Manual"),
        approvalStatus: str(body.approvalStatus, "Pending"),
      },
      include: {
        _count: { select: { applications: true, testSubmissions: true, offerLetters: true } },
      },
    });
    return json(candidate, 201);
  });
}
