import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";
import { EMPLOYMENT_TYPES, JOB_STATUSES } from "@/lib/constants";
import { sendViaGmail } from "@/lib/gmail";
import { getStorage } from "@/lib/storage";
import { DEFAULT_EMAIL_TEMPLATES, interpolateTemplate } from "@/lib/templates";

/** GET /api/jobs — list all vacancies */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const jobs = await db.job.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        defaultTest: { select: { id: true, title: true } },
        _count: { select: { applications: true } },
      },
    });
    return json(jobs);
  });
}

/** POST /api/jobs — create vacancy & optionally auto-fire email with JD to Braninmine + CC Internal Teams */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const title = str(body.title).trim();
    if (!title) throw new ApiError(400, "Job title is required");
    const employmentType = str(body.employmentType, "Full-time");
    if (!(EMPLOYMENT_TYPES as readonly string[]).includes(employmentType)) {
      throw new ApiError(400, "Invalid employment type");
    }
    const jobStatus = str(body.status, "Open");
    if (!(JOB_STATUSES as readonly string[]).includes(jobStatus)) {
      throw new ApiError(400, "Invalid job status");
    }
    const rawOpenings = Number(body.openings);
    const openings = Number.isFinite(rawOpenings) && rawOpenings >= 1 ? Math.floor(rawOpenings) : 1;
    const defaultTestId = str(body.defaultTestId).trim() || null;

    const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    const notifyTo = str(body.notifyTo).trim() || setting?.vacancyNotifyTo || "";
    const notifyCc = str(body.notifyCc).trim() || setting?.vacancyNotifyCc || "";
    const jdFileKey = str(body.jdFileKey).trim();
    const jdFileName = str(body.jdFileName).trim();

    let job = await db.job.create({
      data: {
        title,
        department: str(body.department),
        openings,
        description: str(body.description),
        jdFileKey,
        jdFileName,
        skills: str(body.skills),
        experience: str(body.experience),
        location: str(body.location),
        salary: str(body.salary),
        employmentType,
        status: jobStatus,
        published: false,
        notifyTo,
        notifyCc,
        infoFormUrl: str(body.infoFormUrl),
        aptitudeFormUrl: str(body.aptitudeFormUrl),
        defaultTestId,
      },
      include: {
        defaultTest: { select: { id: true, title: true } },
        _count: { select: { applications: true } },
      },
    });

    let dispatchSent = false;
    let dispatchError: string | null = null;

    if (body.sendDispatchEmail === true && notifyTo) {
      const tpl =
        (await db.emailTemplate.findUnique({ where: { slug: "vacancy-dispatch" } })) ||
        DEFAULT_EMAIL_TEMPLATES.find((t) => t.slug === "vacancy-dispatch");

      const vars = {
        job_title: job.title,
        department: job.department || "Enertech",
        openings: String(job.openings),
        location: job.location || "Pune, India",
        jd_summary: job.description || "Please see the attached Job Description document.",
        hr_email: setting?.hrEmail || "hr@enertechups.com",
      };

      const subject = interpolateTemplate(
        str(body.dispatchSubject).trim() || tpl?.subject || `New Vacancy — ${job.title}`,
        vars
      );
      const emailBody = interpolateTemplate(
        str(body.dispatchBody).trim() || tpl?.body || `Please post ${job.title} (${job.openings} openings).`,
        vars
      );

      let attachment: { filename: string; contentType: string; content: Buffer } | undefined;
      if (jdFileKey && jdFileName) {
        const fileBuf = await getStorage().read(jdFileKey);
        if (fileBuf) {
          const ext = jdFileName.toLowerCase().split(".").pop();
          const mime =
            ext === "pdf"
              ? "application/pdf"
              : ext === "docx"
                ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                : "application/msword";
          attachment = { filename: jdFileName, contentType: mime, content: fileBuf };
        }
      }

      try {
        const sent = await sendViaGmail({
          to: notifyTo,
          cc: notifyCc,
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
            toEmail: notifyTo,
            ccEmail: notifyCc,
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
        await db.emailLog.create({
          data: {
            toEmail: notifyTo,
            ccEmail: notifyCc,
            subject,
            body: emailBody,
            templateSlug: "vacancy-dispatch",
            direction: "OUTBOUND",
            status: "FAILED",
            error: dispatchError,
          },
        });
      }
    }

    return json({ ...job, dispatchSent, dispatchError }, 201);
  });
}
