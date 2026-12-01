import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { ApiError, getPublicOrigin, handle, json, readJson, requireAuth, str } from "@/lib/api";
import { sendViaGmail } from "@/lib/gmail";
import { DEFAULT_EMAIL_TEMPLATES, interpolateTemplate } from "@/lib/templates";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/candidates/:id/approve
 * Supports Enertech's two-step per-candidate selector:
 *   formType: "INTRO" | "TEST" | "NONE"
 *   - INTRO: selects Intro + PDF Resume Google Form (or built-in fallback), sets introStatus="Approved & Sent", auto-fires email
 *   - TEST: selects specific Role Aptitude Test Google Form (or built-in test), sets testStatus="Approved & Sent", assignedTestName, auto-fires email
 */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    await requireAuth(req);
    const { id } = await params;
    const body = await readJson<Record<string, unknown>>(req);

    const candidate = await db.candidate.findUnique({
      where: { id },
      include: {
        applications: {
          orderBy: { appliedAt: "desc" },
          include: { job: true },
        },
      },
    });
    if (!candidate) throw new ApiError(404, "Candidate not found");

    const formType = str(body.formType || body.actionType, "INTRO").toUpperCase();
    const googleFormId = str(body.googleFormId).trim();
    const testId = str(body.testId).trim();
    const jobId = str(body.jobId).trim() || candidate.applications[0]?.jobId || null;
    const primaryApp = jobId ? candidate.applications.find((app) => app.jobId === jobId) : undefined;
    const origin = getPublicOrigin(req);

    const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });

    let selectedFormName = "";
    let generatedLink = str(body.googleFormUrl).trim();
    let submissionId: string | null = null;
    let templateSlug = "candidate-info-form";

    if (formType === "INTRO" || formType === "GOOGLE_FORM") {
      if (testId) {
        const form = await db.aptitudeTest.findUnique({ where: { id: testId } });
        if (!form?.active || form.purpose !== "INFO_FORM") throw new ApiError(404, "Selected built-in intro form not found");
        const token = randomUUID().replace(/-/g, "").slice(0, 18);
        const sub = await db.testSubmission.create({
          data: { token, candidateId: id, applicationId: primaryApp?.id ?? null, testId, formType: "INFO_FORM", source: "BUILTIN", mode: "EMAIL", title: form.title, status: "Pending" },
        });
        submissionId = sub.id;
        generatedLink = `${origin}/test/${token}`;
        selectedFormName = form.title;
      } else if (googleFormId && googleFormId !== "__BUILTIN_EUPL__") {
        const gf = await db.googleFormConfig.findUnique({ where: { id: googleFormId } });
        if (!gf?.active || gf.purpose !== "INFO_FORM") throw new ApiError(404, "Selected Google Form not found");
        generatedLink = gf.formUrl;
        selectedFormName = gf.name;
        const sub = await db.testSubmission.create({
          data: {
            token: `gf-${randomUUID().slice(0, 14)}`,
            candidateId: id,
            applicationId: primaryApp?.id ?? null,
            googleFormId: gf.id,
            formType: "INFO_FORM",
            source: "GOOGLE_FORM",
            mode: "EMAIL",
            title: gf.name,
            status: "Pending",
          },
        });
        submissionId = sub.id;
      } else if (!generatedLink && googleFormId !== "__BUILTIN_EUPL__") {
        const defaultIntro = await db.googleFormConfig.findFirst({
          where: { purpose: "INFO_FORM", active: true },
          orderBy: { createdAt: "asc" },
        });
        if (defaultIntro) {
          generatedLink = defaultIntro.formUrl;
          selectedFormName = defaultIntro.name;
          const sub = await db.testSubmission.create({
            data: {
              token: `gf-${randomUUID().slice(0, 14)}`,
              candidateId: id,
              applicationId: primaryApp?.id ?? null,
              googleFormId: defaultIntro.id,
              formType: "INFO_FORM",
              source: "GOOGLE_FORM",
              mode: "EMAIL",
              title: defaultIntro.name,
              status: "Pending",
            },
          });
          submissionId = sub.id;
        } else if (setting?.defaultInfoFormUrl) {
          generatedLink = setting.defaultInfoFormUrl;
          selectedFormName = "Intro + Resume Form";
        }
      }

      if (!generatedLink) {
        const token = randomUUID().replace(/-/g, "").slice(0, 18);
        await db.candidateFormToken.create({ data: { token, candidateId: id, jobId } });
        const sub = await db.testSubmission.create({
          data: {
            token,
            candidateId: id,
            applicationId: primaryApp?.id ?? null,
            formType: "INFO_FORM",
            source: "BUILTIN",
            mode: "EMAIL",
            title: "Candidate Information Form (EUPL/HR/FR/01)",
            status: "Pending",
          },
        });
        submissionId = sub.id;
        generatedLink = `${origin}/form/${token}`;
        selectedFormName = "Candidate Information Form (EUPL/HR/FR/01)";
      }
      templateSlug = "candidate-info-form";
    } else if (formType === "TEST" || formType === "BUILTIN_TEST") {
      templateSlug = "aptitude-test-invite";
      if (googleFormId) {
        const gf = await db.googleFormConfig.findUnique({ where: { id: googleFormId } });
        if (!gf?.active || gf.purpose !== "APTITUDE_TEST") throw new ApiError(404, "Selected Aptitude Test Google Form not found");
        generatedLink = gf.formUrl;
        selectedFormName = gf.name;
        const sub = await db.testSubmission.create({
          data: {
            token: `gf-${randomUUID().slice(0, 14)}`,
            candidateId: id,
            applicationId: primaryApp?.id ?? null,
            googleFormId: gf.id,
            formType: "APTITUDE_TEST",
            source: "GOOGLE_FORM",
            mode: "EMAIL",
            title: gf.name,
            status: "Pending",
          },
        });
        submissionId = sub.id;
      } else if (testId) {
        const test = await db.aptitudeTest.findUnique({ where: { id: testId } });
        if (!test?.active || test.purpose !== "APTITUDE_TEST") throw new ApiError(404, "Aptitude test not found");
        const token = randomUUID().replace(/-/g, "").slice(0, 18);
        const mode = str(body.mode, "EMAIL").toUpperCase() === "WALKIN" ? "WALKIN" : "EMAIL";
        const sub = await db.testSubmission.create({
          data: {
            token,
            candidateId: id,
            applicationId: primaryApp?.id ?? null,
            testId,
            formType: "APTITUDE_TEST",
            source: "BUILTIN",
            mode,
            title: test.title,
            status: "Pending",
          },
        });
        submissionId = sub.id;
        generatedLink = `${origin}/test/${token}`;
        selectedFormName = test.title;
      } else if (!generatedLink) {
        throw new ApiError(400, "Please choose which Aptitude Test to send");
      }
    }

    const candidateUpdate: Record<string, unknown> = {
      approvalStatus: "Approved",
      approvedAt: new Date(),
    };
    if (formType === "INTRO" || formType === "GOOGLE_FORM") {
      candidateUpdate.introStatus = "Link ready";
    } else if (formType === "TEST" || formType === "BUILTIN_TEST") {
      candidateUpdate.testStatus = "Link ready";
      if (selectedFormName) candidateUpdate.assignedTestName = selectedFormName;
    }

    await db.candidate.update({ where: { id }, data: candidateUpdate });

    // Move linked application stage if appropriate
    if (primaryApp) {
      const targetStage =
        formType === "TEST" || formType === "BUILTIN_TEST"
          ? ["Applied", "Screening"].includes(primaryApp.stage) ? "Aptitude Test" : null
          : primaryApp.stage === "Applied"
            ? "Screening"
            : null;
      if (targetStage && primaryApp.stage !== targetStage) {
        await db.application.update({
          where: { id: primaryApp.id },
          data: {
            stage: targetStage,
            history: { create: { previousStage: primaryApp.stage, newStage: targetStage } },
          },
        });
      }
    }

    let emailSent = false;
    let emailError: string | null = null;
    const shouldSendEmail = body.sendEmail !== false && formType !== "NONE" && Boolean(candidate.email);

    if (shouldSendEmail && candidate.email) {
      const tpl =
        (await db.emailTemplate.findUnique({ where: { slug: templateSlug } })) ||
        DEFAULT_EMAIL_TEMPLATES.find((t) => t.slug === templateSlug);

      const vars = {
        candidate_name: candidate.name,
        candidate_email: candidate.email,
        job_title: primaryApp?.job?.title || "Enertech Opening",
        company_name: setting?.companyName || "Enertech",
        hr_email: setting?.hrEmail || "hr@enertechups.com",
        form_link: generatedLink,
        test_link: generatedLink,
        test_title: selectedFormName || "Aptitude Assessment",
      };

      const subject = interpolateTemplate(
        str(body.emailSubject).trim() || tpl?.subject || "Enertech HR — Next Step",
        vars
      );
      const emailBody = interpolateTemplate(
        str(body.emailBody).trim() ||
          tpl?.body ||
          `Dear ${candidate.name},\n\nPlease complete the form:\n${generatedLink}`,
        vars
      );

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
            templateSlug,
            direction: "OUTBOUND",
            gmailMessageId: sent.messageId,
            status: "SENT",
          },
        });
      } catch (err) {
        emailError = err instanceof Error ? err.message : "Failed to send email via Gmail";
        await db.emailLog.create({
          data: {
            candidateId: id,
            toEmail: candidate.email,
            subject,
            body: emailBody,
            templateSlug,
            direction: "OUTBOUND",
            status: "FAILED",
            error: emailError,
          },
        });
      }
    }

    if (emailSent) {
      const field = formType === "INTRO" || formType === "GOOGLE_FORM" ? "introStatus" : "testStatus";
      await db.candidate.updateMany({ where: { id, [field]: "Link ready" }, data: { [field]: "Approved & Sent" } });
    }

    return json({
      ok: true,
      formType,
      selectedFormName,
      generatedLink,
      submissionId,
      emailSent,
      emailError,
    });
  });
}
