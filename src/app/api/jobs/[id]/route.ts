import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";
import { EMPLOYMENT_TYPES, JOB_STATUSES } from "@/lib/constants";
import { sendViaGmail } from "@/lib/gmail";
import { getStorage } from "@/lib/storage";
import { DEFAULT_EMAIL_TEMPLATES, interpolateTemplate } from "@/lib/templates";

type Params = { params: Promise<{ id: string }> };

/** GET /api/jobs/:id */
export async function GET(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const job = await db.job.findUnique({
      where: { id },
      include: {
        defaultTest: { select: { id: true, title: true } },
        applications: {
          orderBy: { appliedAt: "desc" },
          include: {
            candidate: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                skills: true,
                experience: true,
                location: true,
                approvalStatus: true,
                introStatus: true,
                testStatus: true,
              },
            },
            interviews: { orderBy: { date: "desc" } },
          },
        },
        _count: { select: { applications: true } },
      },
    });
    if (!job) throw new ApiError(404, "Job not found");
    return json(job);
  });
}

/** PUT /api/jobs/:id — update vacancy & optionally re-send dispatch email */
export async function PUT(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const body = await readJson<Record<string, unknown>>(req);
    const existing = await db.job.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Job not found");

    const data: Record<string, unknown> = {};
    if ("title" in body) {
      const title = str(body.title).trim();
      if (!title) throw new ApiError(400, "Job title is required");
      data.title = title;
    }
    for (const key of [
      "department",
      "description",
      "jdFileKey",
      "jdFileName",
      "notifyTo",
      "notifyCc",
      "skills",
      "experience",
      "location",
      "salary",
      "infoFormUrl",
      "aptitudeFormUrl",
    ] as const) {
      if (key in body) data[key] = str(body[key]);
    }
    if ("openings" in body) {
      const n = Number(body.openings);
      if (Number.isFinite(n) && n >= 1) data.openings = Math.floor(n);
    }
    if ("defaultTestId" in body) {
      const tid = str(body.defaultTestId).trim();
      data.defaultTestId = tid || null;
    }
    if ("employmentType" in body) {
      const et = str(body.employmentType);
      if (!(EMPLOYMENT_TYPES as readonly string[]).includes(et)) throw new ApiError(400, "Invalid employment type");
      data.employmentType = et;
    }
    if ("status" in body) {
      const st = str(body.status);
      if (!(JOB_STATUSES as readonly string[]).includes(st)) throw new ApiError(400, "Invalid job status");
      data.status = st;
    }

    let job = await db.job.update({
      where: { id },
      data,
      include: {
        defaultTest: { select: { id: true, title: true } },
        _count: { select: { applications: true } },
      },
    });

    let dispatchSent = false;
    let dispatchError: string | null = null;
    if (body.sendDispatchEmail === true && job.notifyTo) {
      const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
      const tpl =
        (await db.emailTemplate.findUnique({ where: { slug: "vacancy-dispatch" } })) ||
        DEFAULT_EMAIL_TEMPLATES.find((t) => t.slug === "vacancy-dispatch");
      const vars = {
        job_title: job.title,
        department: job.department || "Enertech",
        openings: String(job.openings),
        location: job.location || "Pune, India",
        jd_summary: job.description || "Please see the attached Job Description.",
        hr_email: setting?.hrEmail || "hr@enertechups.com",
      };
      const subject = interpolateTemplate(str(body.dispatchSubject).trim() || tpl?.subject || job.title, vars);
      const emailBody = interpolateTemplate(str(body.dispatchBody).trim() || tpl?.body || job.description, vars);

      let attachment: { filename: string; contentType: string; content: Buffer } | undefined;
      if (job.jdFileKey && job.jdFileName) {
        const fileBuf = await getStorage().read(job.jdFileKey);
        if (fileBuf) {
          const ext = job.jdFileName.toLowerCase().split(".").pop();
          const mime =
            ext === "pdf"
              ? "application/pdf"
              : ext === "docx"
                ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                : "application/msword";
          attachment = { filename: job.jdFileName, contentType: mime, content: fileBuf };
        }
      }

      try {
        const sent = await sendViaGmail({
          to: job.notifyTo,
          cc: job.notifyCc,
          subject,
          bodyText: emailBody,
          attachment,
        });
        dispatchSent = true;
        job = await db.job.update({
          where: { id: job.id },
          data: { notifiedAt: new Date() },
          include: {
            defaultTest: { select: { id: true, title: true } },
            _count: { select: { applications: true } },
          },
        });
        await db.emailLog.create({
          data: {
            toEmail: job.notifyTo,
            ccEmail: job.notifyCc,
            fromEmail: sent.fromEmail,
            subject,
            body: emailBody,
            templateSlug: "vacancy-dispatch",
            direction: "OUTBOUND",
            gmailMessageId: sent.messageId,
            status: "SENT",
          },
        });
      } catch (err) {
        dispatchError = err instanceof Error ? err.message : "Failed to dispatch vacancy email";
      }
    }

    return json({ ...job, dispatchSent, dispatchError });
  });
}

/** DELETE /api/jobs/:id */
export async function DELETE(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const existing = await db.job.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Job not found");
    await db.job.delete({ where: { id } });
    return json({ ok: true });
  });
}
