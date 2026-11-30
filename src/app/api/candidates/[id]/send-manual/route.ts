import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { ApiError, getPublicOrigin, handle, json, readJson, requireAuth, str } from "@/lib/api";
import { sendViaGmail } from "@/lib/gmail";
import { DEFAULT_EMAIL_TEMPLATES, interpolateTemplate } from "@/lib/templates";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/candidates/:id/send-manual
 * Creates a single-use HR Policy Manual reading + acknowledgement link for the candidate
 * based on their current stage, and optionally emails it via connected HR Gmail.
 */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const body = await readJson<Record<string, unknown>>(req).catch(() => ({} as Record<string, unknown>));

    const [candidate, setting] = await Promise.all([
      db.candidate.findUnique({
        where: { id },
        include: {
          applications: { orderBy: { appliedAt: "desc" }, include: { job: true } },
        },
      }),
      db.workspaceSetting.findUnique({ where: { id: "default" } }),
    ]);

    if (!candidate) throw new ApiError(404, "Candidate not found");
    if (!setting?.hrManualKey) {
      throw new ApiError(400, "No HR Policy Manual PDF uploaded yet. Upload it once in Settings → Branding & HR Manual.");
    }

    const primaryApp = candidate.applications[0];
    const stageAtSend = str(body.stageAtSend, primaryApp?.stage || candidate.approvalStatus || "Offer");
    const token = `man-${randomUUID().replace(/-/g, "").slice(0, 18)}`;

    const ack = await db.hrManualAck.create({
      data: {
        token,
        candidateId: id,
        applicationId: primaryApp?.id ?? null,
        stageAtSend,
        status: "Pending",
      },
    });

    const origin = getPublicOrigin(req);
    const manualUrl = `${origin}/manual/${token}`;

    let emailSent = false;
    let emailError: string | null = null;
    const shouldSendEmail = body.sendEmail !== false && Boolean(candidate.email);

    if (shouldSendEmail && candidate.email) {
      const tpl =
        (await db.emailTemplate.findUnique({ where: { slug: "hr-manual-share" } })) ||
        DEFAULT_EMAIL_TEMPLATES.find((t) => t.slug === "hr-manual-share");

      const vars = {
        candidate_name: candidate.name,
        candidate_email: candidate.email,
        job_title: primaryApp?.job?.title || candidate.appliedPosition || "Enertech Opening",
        manual_link: manualUrl,
        company_name: setting?.companyName || "Enertech",
        hr_email: setting?.hrEmail || "hr@enertechups.com",
      };

      const subject = str(body.emailSubject).trim()
        ? interpolateTemplate(str(body.emailSubject), vars)
        : interpolateTemplate(tpl?.subject || "Enertech HR Policy Manual — Please Read & Acknowledge", vars);
      const emailBody = str(body.emailBody).trim()
        ? interpolateTemplate(str(body.emailBody), vars)
        : interpolateTemplate(tpl?.body || `Please read and acknowledge our HR Manual:\n\n{{manual_link}}`, vars);

      try {
        const sent = await sendViaGmail({
          to: candidate.email,
          subject,
          bodyText: emailBody,
        });
        emailSent = true;
        await db.emailLog.create({
          data: {
            candidateId: id,
            toEmail: candidate.email,
            fromEmail: sent.fromEmail,
            subject,
            body: emailBody,
            templateSlug: "hr-manual-share",
            direction: "OUTBOUND",
            gmailMessageId: sent.messageId,
            status: "SENT",
          },
        });
      } catch (err) {
        emailError = err instanceof Error ? err.message : "Email delivery failed";
        await db.emailLog.create({
          data: {
            candidateId: id,
            toEmail: candidate.email,
            subject,
            body: emailBody,
            templateSlug: "hr-manual-share",
            direction: "OUTBOUND",
            status: "FAILED",
            error: emailError,
          },
        });
      }
    }

    return json({ ok: true, ack, manualUrl, emailSent, emailError }, 201);
  });
}
