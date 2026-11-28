import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";
import { parseEuplCsv } from "@/lib/eupl-form";

/**
 * POST /api/submissions/import-eupl
 * Imports an EUPL/HR/FR/01 spreadsheet CSV output from the UI,
 * parses all 6 structured blocks, updates or creates Candidate, and saves a TestSubmission dossier.
 */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const csvText = str(body.csvText);
    if (!csvText.trim()) throw new ApiError(400, "CSV content is required");

    const parsed = parseEuplCsv(csvText);
    const candidateIdInput = str(body.candidateId).trim();
    const email = parsed.personal.email.trim().toLowerCase();
    const phone = parsed.personal.contact1.trim();
    const name = parsed.personal.name.trim() || "Candidate (EUPL Import)";

    let candidate = candidateIdInput
      ? await db.candidate.findUnique({ where: { id: candidateIdInput } })
      : null;

    if (!candidate && email) {
      candidate = await db.candidate.findFirst({ where: { email } });
    }
    if (!candidate && phone) {
      candidate = await db.candidate.findFirst({ where: { phone } });
    }

    const grad = parsed.academics.find((a) => a.course || a.level === "Graduation");
    const totalExp = parsed.experience.find((e) => e.totalExp)?.totalExp || "";
    const currentOrg = parsed.experience[0]?.organization || "";
    const currentCtc = parsed.experience[0]?.currentCtc || "";

    if (!candidate) {
      candidate = await db.candidate.create({
        data: {
          name,
          email,
          phone,
          dob: parsed.personal.dob,
          address: parsed.personal.permanentAddress || parsed.personal.temporaryAddress,
          qualification: grad?.course || "",
          experience: totalExp,
          currentCompany: currentOrg,
          currentCtc,
          expectedCtc: parsed.personal.salaryExpectations,
          source: "Manual",
          approvalStatus: "Approved",
          introStatus: "Submitted",
          infoFormSubmittedAt: new Date(),
        },
      });
    } else {
      await db.candidate.update({
        where: { id: candidate.id },
        data: {
          name: parsed.personal.name || candidate.name,
          email: email || candidate.email,
          phone: phone || candidate.phone,
          dob: parsed.personal.dob || candidate.dob,
          address: parsed.personal.permanentAddress || parsed.personal.temporaryAddress || candidate.address,
          qualification: grad?.course || candidate.qualification,
          experience: totalExp || candidate.experience,
          currentCompany: currentOrg || candidate.currentCompany,
          currentCtc: currentCtc || candidate.currentCtc,
          expectedCtc: parsed.personal.salaryExpectations || candidate.expectedCtc,
          introStatus: "Submitted",
          infoFormSubmittedAt: new Date(),
        },
      });
    }

    const app = await db.application.findFirst({
      where: { candidateId: candidate.id },
      orderBy: { appliedAt: "desc" },
    });

    const submission = await db.testSubmission.create({
      data: {
        token: randomUUID().replace(/-/g, "").slice(0, 18),
        candidateId: candidate.id,
        applicationId: app?.id ?? null,
        formType: "INFO_FORM",
        source: "BUILTIN",
        mode: "EMAIL",
        title: str(body.title, "Candidate Information Form (EUPL/HR/FR/01)"),
        status: "Submitted",
        structuredFormJson: JSON.stringify(parsed),
        submittedAt: new Date(),
      },
      include: {
        candidate: true,
        application: { include: { job: { select: { id: true, title: true, department: true, location: true } } } },
        answers: true,
      },
    });

    return json(submission, 201);
  });
}
