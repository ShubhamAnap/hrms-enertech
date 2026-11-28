import { db } from "@/lib/db";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";
import { sendViaGmail } from "@/lib/gmail";

/** POST /api/gmail/send — send email via connected Gmail account & record EmailLog */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    const to = str(body.to).trim();
    const cc = str(body.cc).trim();
    const subject = str(body.subject).trim();
    const bodyText = str(body.body).trim();
    const bodyHtml = str(body.bodyHtml).trim() || undefined;
    const candidateId = str(body.candidateId).trim() || null;
    const templateSlug = str(body.templateSlug).trim();
    const offerId = str(body.offerId).trim() || null;

    if (!to) throw new ApiError(400, "Recipient email is required");
    if (!subject) throw new ApiError(400, "Email subject is required");
    if (!bodyText && !bodyHtml) throw new ApiError(400, "Email body is required");

    try {
      const sent = await sendViaGmail({ to, cc, subject, bodyText, bodyHtml });
      const log = await db.emailLog.create({
        data: {
          candidateId,
          toEmail: to,
          ccEmail: cc,
          fromEmail: sent.fromEmail,
          subject,
          body: bodyText || subject,
          templateSlug,
          direction: "OUTBOUND",
          gmailMessageId: sent.messageId,
          status: "SENT",
        },
      });
      if (offerId) {
        await db.offerLetter.update({
          where: { id: offerId },
          data: { status: "Sent", sentAt: new Date() },
        }).catch(() => {});
      }
      return json({ ok: true, log });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to send email";
      await db.emailLog.create({
        data: {
          candidateId,
          toEmail: to,
          ccEmail: cc,
          subject,
          body: bodyText || subject,
          templateSlug,
          direction: "OUTBOUND",
          status: "FAILED",
          error: msg,
        },
      });
      throw new ApiError(400, msg);
    }
  });
}
