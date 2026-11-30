import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { getResumeParser } from "@/lib/resume-parser";
import { fetchAndStoreResumeFromUrl, parseWebsiteApplicationEmail } from "@/lib/gmail";
import { ApiError, handle, json, requireAuth } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/candidates/:id/extract-snapshot
 * Re-parses candidate notes, inbound email logs, and stored/linked PDF resumes
 * to populate Applied Position, Candidate Snapshot, and Resume (PDF) cleanly.
 */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;

    const candidate = await db.candidate.findUnique({
      where: { id },
      include: {
        emailLogs: { where: { direction: "INBOUND" }, orderBy: { createdAt: "desc" }, take: 5 },
      },
    });
    if (!candidate) throw new ApiError(404, "Candidate not found");

    const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    const websiteSender = setting?.websiteSenderEmail || "sales@enertechups.com";

    const combinedText = [
      candidate.notes || "",
      ...candidate.emailLogs.map((l) => `Subject: ${l.subject}\n${l.body}`),
    ]
      .filter(Boolean)
      .join("\n\n");

    const subjectMatch = combinedText.match(/^Subject:\s*(.+)$/im);
    const subject = subjectMatch?.[1]?.trim() || candidate.emailLogs[0]?.subject || "";
    const parsedEmail = parseWebsiteApplicationEmail(combinedText, subject, websiteSender);

    let resumeKey = candidate.resume;
    let resumeName = candidate.resumeName;
    const resumeUrl = candidate.externalResumeUrl || parsedEmail.resumeUrl;
    let parsedResume: ReturnType<ReturnType<typeof getResumeParser>["parse"]> = {
      name: "",
      email: "",
      phone: "",
      skills: "",
      experience: "",
      education: "",
    };

    if (!resumeKey && resumeUrl) {
      const fetched = await fetchAndStoreResumeFromUrl(resumeUrl, setting?.website);
      if (fetched) {
        resumeKey = fetched.resumeKey;
        resumeName = fetched.resumeName;
        parsedResume = fetched.parsedResume;
      }
    } else if (resumeKey) {
      const buf = await getStorage().read(resumeKey);
      if (buf) {
        try {
          const parser = getResumeParser();
          const txt = await parser.extractText(buf, resumeName || "resume.pdf");
          if (txt) parsedResume = parser.parse(txt);
        } catch {
          // non-blocking
        }
      }
    }

    await db.candidate.update({
      where: { id },
      data: {
        ...(resumeKey && !candidate.resume ? { resume: resumeKey, resumeName } : {}),
        ...(resumeUrl && !candidate.externalResumeUrl ? { externalResumeUrl: resumeUrl } : {}),
        ...((parsedEmail.position && !candidate.appliedPosition) ? { appliedPosition: parsedEmail.position } : {}),
        ...((parsedEmail.qualification || parsedResume.qualification) && !candidate.qualification
          ? { qualification: parsedEmail.qualification || parsedResume.qualification || "" }
          : {}),
        ...((parsedEmail.currentCompany || parsedResume.currentCompany) && !candidate.currentCompany
          ? { currentCompany: parsedEmail.currentCompany || parsedResume.currentCompany || "" }
          : {}),
        ...((parsedEmail.currentCtc || parsedResume.currentCtc) && !candidate.currentCtc
          ? { currentCtc: parsedEmail.currentCtc || parsedResume.currentCtc || "" }
          : {}),
        ...((parsedEmail.expectedCtc || parsedResume.expectedCtc) && !candidate.expectedCtc
          ? { expectedCtc: parsedEmail.expectedCtc || parsedResume.expectedCtc || "" }
          : {}),
        ...((parsedEmail.noticePeriod || parsedResume.noticePeriod) && !candidate.noticePeriod
          ? { noticePeriod: parsedEmail.noticePeriod || parsedResume.noticePeriod || "" }
          : {}),
        ...((parsedEmail.skills || parsedResume.skills) && !candidate.skills
          ? { skills: parsedEmail.skills || parsedResume.skills || "" }
          : {}),
        ...((parsedEmail.experience || parsedResume.experience) && !candidate.experience
          ? { experience: parsedEmail.experience || parsedResume.experience || "" }
          : {}),
        ...((parsedEmail.education || parsedResume.education) && !candidate.education
          ? { education: parsedEmail.education || parsedResume.education || "" }
          : {}),
        ...((parsedEmail.location || parsedResume.location) && !candidate.location
          ? { location: parsedEmail.location || parsedResume.location || "" }
          : {}),
      },
    });

    // Return refreshed full CandidateDetail
    const refreshed = await db.candidate.findUnique({
      where: { id },
      include: {
        applications: {
          orderBy: { appliedAt: "desc" },
          include: {
            job: {
              select: {
                id: true,
                title: true,
                department: true,
                location: true,
                status: true,
                employmentType: true,
                aptitudeFormUrl: true,
                defaultTestId: true,
              },
            },
            history: { orderBy: { changedAt: "asc" } },
            interviews: { orderBy: { date: "desc" } },
          },
        },
        testSubmissions: {
          orderBy: { createdAt: "desc" },
          include: {
            answers: true,
            test: { select: { id: true, title: true, passingPercent: true } },
            googleForm: { select: { id: true, name: true, formUrl: true } },
          },
        },
        emailLogs: { orderBy: { createdAt: "desc" }, take: 25 },
        offerLetters: { orderBy: { createdAt: "desc" } },
        formTokens: { orderBy: { createdAt: "desc" }, take: 5 },
        hrManualAcks: { orderBy: { createdAt: "desc" } },
        _count: { select: { applications: true, testSubmissions: true, offerLetters: true } },
      },
    });

    return json(refreshed);
  });
}
