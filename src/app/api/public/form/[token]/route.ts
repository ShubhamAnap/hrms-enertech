import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { ApiError, handle, json } from "@/lib/api";
import { emptyEuplFormData, EuplFormData, normalizeEuplFormData } from "@/lib/eupl-form";

type Params = { params: Promise<{ token: string }> };

/** GET /api/public/form/:token — load candidate info form prefill (EUPL/HR/FR/01) */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const record = await db.candidateFormToken.findUnique({
      where: { token },
      include: {
        candidate: true,
        job: { select: { id: true, title: true, department: true, location: true } },
      },
    });
    if (!record) throw new ApiError(404, "Form link is invalid or expired");
    const company = await db.workspaceSetting.findUnique({
      where: { id: "default" }, select: { companyName: true, tagline: true, website: true },
    });
    if (record.status !== "Pending") return json({ status: record.status, submittedAt: record.submittedAt, company });
    const eupl = emptyEuplFormData({
        name: record.candidate.name,
        email: record.candidate.email,
        phone: record.candidate.phone,
        dob: record.candidate.dob,
        address: record.candidate.address,
        qualification: record.candidate.qualification,
        experience: record.candidate.experience,
        currentCompany: record.candidate.currentCompany,
        currentCtc: record.candidate.currentCtc,
        expectedCtc: record.candidate.expectedCtc,
        position: record.job?.title || "",
      });

    return json({
      token: record.token,
      status: record.status,
      submittedAt: record.submittedAt,
      job: record.job,
      company,
      eupl,
    });
  });
}

/** POST /api/public/form/:token — submit structured EUPL/HR/FR/01 candidate information form */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    const { token } = await params;
    const record = await db.candidateFormToken.findUnique({ where: { token } });
    if (!record) throw new ApiError(404, "Form link is invalid or expired");

    const form = await req.formData().catch(() => null);
    if (!form) throw new ApiError(400, "Expected multipart/form-data");

    if (record.status !== "Pending") throw new ApiError(409, "This form has already been submitted");
    return db.$transaction(async (tx) => {
      const submittedAt = new Date();
      const claimed = await tx.candidateFormToken.updateMany({ where: { id: record.id, status: "Pending" }, data: { status: "Submitted", submittedAt } });
      if (!claimed.count) throw new ApiError(409, "This form has already been submitted");
      let resumePatch: { resume?: string; resumeName?: string } = {};
      const file = form.get("resume");
      if (file instanceof File && file.size > 0) {
        if (file.size > 10 * 1024 * 1024) throw new ApiError(400, "Resume file is too large (max 10 MB)");
        const buffer = Buffer.from(await file.arrayBuffer());
        const key = await getStorage().save("resumes", file.name || "resume.pdf", buffer, tx);
        resumePatch = { resume: key, resumeName: file.name || "resume.pdf" };
      }

      let photoKey = "";
      const photoFile = form.get("photo");
      if (photoFile instanceof File && photoFile.size > 0) {
        if (photoFile.size > 5 * 1024 * 1024) throw new ApiError(400, "Photo is too large (max 5 MB)");
        const buffer = Buffer.from(await photoFile.arrayBuffer());
        photoKey = await getStorage().save("photos", photoFile.name || "photo.jpg", buffer, tx);
      }

      const rawStructured = String(form.get("structuredJson") || "").trim();
      let structured: EuplFormData | null = null;
      if (rawStructured) {
        try {
          structured = normalizeEuplFormData(JSON.parse(rawStructured));
        } catch {
          throw new ApiError(400, "Invalid candidate form");
        }
      }

      const name = structured?.personal.name.trim() || String(form.get("name") || "").trim();
      if (!name) throw new ApiError(400, "Full name is required");

      if (structured) {
        structured.officeUse = emptyEuplFormData().officeUse;
        structured.personal.photoKey = photoKey;
      }

      const phone = structured?.personal.contact1.trim() || String(form.get("phone") || "").trim();
      const dob = structured?.personal.dob.trim() || String(form.get("dob") || "").trim();
      const address =
        structured?.personal.permanentAddress.trim() ||
        structured?.personal.temporaryAddress.trim() ||
        String(form.get("address") || "").trim();
      const grad = structured?.academics.find((a) => a.course.trim()) || null;
      const qualification = grad ? `${grad.level}: ${grad.course}` : String(form.get("qualification") || "").trim();
      const firstExp = structured?.experience.find((e) => e.organization.trim()) || null;
      const experience = firstExp?.totalExp.trim() || String(form.get("experience") || "").trim();
      const currentCompany = firstExp?.organization.trim() || String(form.get("currentCompany") || "").trim();
      const currentCtc = firstExp?.currentCtc.trim() || String(form.get("currentCtc") || "").trim();
      const expectedCtc = structured?.personal.salaryExpectations.trim() || String(form.get("expectedCtc") || "").trim();

      await tx.candidate.update({
        where: { id: record.candidateId },
        data: {
          name,
          phone,
          dob,
          address,
          qualification,
          currentCompany,
          currentCtc,
          expectedCtc,
          experience,
          ...(form.has("skills") ? { skills: String(form.get("skills") || "").trim() } : {}),
          ...(form.has("location") ? { location: String(form.get("location") || "").trim() } : {}),
          ...(form.has("noticePeriod") ? { noticePeriod: String(form.get("noticePeriod") || "").trim() } : {}),

          introStatus: "Submitted",
          infoFormSubmittedAt: new Date(),
          ...resumePatch,
        },
      });

      const app = await tx.application.findFirst({
        where: { candidateId: record.candidateId, ...(record.jobId ? { jobId: record.jobId } : {}) },
        orderBy: { appliedAt: "desc" },
      });

      await tx.testSubmission.upsert({
          where: { token },
          update: {
            title: "Candidate Information Form (EUPL/HR/FR/01)",
            status: "Submitted",
            structuredFormJson: structured ? JSON.stringify(structured) : "",
            submittedAt: new Date(),
          },
          create: {
            token,
            candidateId: record.candidateId,
            applicationId: app?.id ?? null,
            formType: "INFO_FORM",
            source: "BUILTIN",
            mode: "EMAIL",
            title: "Candidate Information Form (EUPL/HR/FR/01)",
            status: "Submitted",
            structuredFormJson: structured ? JSON.stringify(structured) : "",
            submittedAt: new Date(),
          },
        });


      return json({ ok: true });
    }, { timeout: 30000 });
  });
}
