// Enertech HR OS — Google OAuth2 & Gmail REST API helper (send + CC + attachments + website intake parser)

import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { getResumeParser } from "@/lib/resume-parser";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";
const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

export async function getGoogleOAuthConfig(origin?: string): Promise<{
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  configured: boolean;
}> {
  const setting = await db.workspaceSetting.findUnique({
    where: { id: "default" },
    select: {
      googleClientId: true,
      googleClientSecret: true,
      googleRedirectUri: true,
    },
  });

  const clientId = setting?.googleClientId?.trim() || process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = setting?.googleClientSecret?.trim() || process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  const fallbackBase = origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const redirectUri =
    setting?.googleRedirectUri?.trim() ||
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${fallbackBase.replace(/\/$/, "")}/api/gmail/callback`;

  return {
    clientId,
    clientSecret,
    redirectUri,
    configured: Boolean(clientId && clientSecret),
  };
}

export async function isGmailOAuthConfigured(): Promise<boolean> {
  const { configured } = await getGoogleOAuthConfig();
  return configured;
}

export async function getGoogleRedirectUri(origin?: string): Promise<string> {
  const { redirectUri } = await getGoogleOAuthConfig(origin);
  return redirectUri;
}

export async function buildGmailAuthUrl(origin?: string): Promise<string> {
  const { clientId, redirectUri } = await getGoogleOAuthConfig(origin);
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not configured. Save it in Settings → Channels.");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, origin?: string) {
  const { clientId, clientSecret, redirectUri } = await getGoogleOAuthConfig(origin);
  if (!clientId || !clientSecret) {
    throw new Error("Google Client ID and Client Secret must be configured in Settings → Channels.");
  }
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || "Failed to exchange Google OAuth code");
  }

  const profileRes = await fetch(`${GMAIL_API}/profile`, {
    headers: { Authorization: `Bearer ${data.access_token}` },
  });
  const profile = await profileRes.json();
  const email: string = profile.emailAddress || "";
  if (!email) throw new Error("Could not determine Gmail email address from Google profile");

  const expiresAt = new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000);
  const existing = await db.gmailAccount.findUnique({ where: { email } });
  const refreshToken = data.refresh_token || existing?.refreshToken || "";

  return db.gmailAccount.upsert({
    where: { email },
    update: {
      accessToken: data.access_token,
      refreshToken,
      expiresAt,
      scope: data.scope || GMAIL_SCOPES.join(" "),
    },
    create: {
      email,
      accessToken: data.access_token,
      refreshToken,
      expiresAt,
      scope: data.scope || GMAIL_SCOPES.join(" "),
    },
  });
}

export async function getValidGmailAccount() {
  const account = await db.gmailAccount.findFirst({ orderBy: { updatedAt: "desc" } });
  if (!account) return null;

  if (account.expiresAt.getTime() > Date.now() + 60_000) {
    return account;
  }

  if (!account.refreshToken) {
    throw new Error("Gmail access token expired and no refresh token is stored. Please reconnect Gmail in Settings → Channels.");
  }
  const { clientId, clientSecret } = await getGoogleOAuthConfig();
  if (!clientId || !clientSecret) {
    throw new Error("Google Client ID / Client Secret missing. Save them in Settings → Channels.");
  }

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: account.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || "Failed to refresh Gmail token. Please reconnect Gmail.");
  }

  return db.gmailAccount.update({
    where: { id: account.id },
    data: {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000),
    },
  });
}

function toBase64Url(input: string | Buffer): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sendViaGmail({
  to,
  cc,
  subject,
  bodyText,
  bodyHtml,
  attachment,
}: {
  to: string;
  cc?: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  attachment?: { filename: string; contentType: string; content: Buffer };
}): Promise<{ messageId: string; fromEmail: string }> {
  const account = await getValidGmailAccount();
  if (!account) {
    throw new Error("No Gmail account connected. Connect your HR Gmail in Settings → Channels.");
  }

  const boundary = `enertech_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const html =
    bodyHtml ||
    `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#1e293b;white-space:pre-line;">${escapeHtml(bodyText)}</div>`;

  const lines: string[] = [
    `From: Enertech HR <${account.email}>`,
    `To: ${to}`,
    ...(cc && cc.trim() ? [`Cc: ${cc.trim()}`] : []),
    `Subject: =?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`,
    `MIME-Version: 1.0`,
  ];

  if (attachment) {
    lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`, "");
    lines.push(`--${boundary}`);
    lines.push(`Content-Type: text/html; charset="UTF-8"`);
    lines.push(`Content-Transfer-Encoding: base64`, "");
    lines.push(Buffer.from(html, "utf8").toString("base64"), "");
    lines.push(`--${boundary}`);
    lines.push(`Content-Type: ${attachment.contentType}; name="${attachment.filename}"`);
    lines.push(`Content-Disposition: attachment; filename="${attachment.filename}"`);
    lines.push(`Content-Transfer-Encoding: base64`, "");
    lines.push(attachment.content.toString("base64"), "");
    lines.push(`--${boundary}--`);
  } else {
    lines.push(`Content-Type: text/html; charset="UTF-8"`);
    lines.push(`Content-Transfer-Encoding: base64`, "");
    lines.push(Buffer.from(html, "utf8").toString("base64"));
  }

  const raw = toBase64Url(lines.join("\r\n"));
  const res = await fetch(`${GMAIL_API}/messages/send`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "Gmail API failed to send email");
  }
  return { messageId: data.id || "", fromEmail: account.email };
}

type GmailPart = {
  mimeType?: string;
  filename?: string;
  body?: { attachmentId?: string; data?: string; size?: number };
  parts?: GmailPart[];
};

function collectParts(part: GmailPart | undefined, acc: GmailPart[] = []): GmailPart[] {
  if (!part) return acc;
  acc.push(part);
  if (Array.isArray(part.parts)) {
    for (const child of part.parts) collectParts(child, acc);
  }
  return acc;
}

function decodeBase64Url(data: string): string {
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(b64, "base64").toString("utf8");
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractBodyText(payload: GmailPart | undefined): string {
  const parts = collectParts(payload);
  const plain = parts.find((p) => p.mimeType === "text/plain" && p.body?.data);
  if (plain?.body?.data) return decodeBase64Url(plain.body.data);
  const html = parts.find((p) => p.mimeType === "text/html" && p.body?.data);
  if (html?.body?.data) return stripHtml(decodeBase64Url(html.body.data));
  return "";
}

function parseFromHeader(raw: string): { name: string; email: string } {
  const m = raw.match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
  if (m) return { name: (m[1] || "").trim(), email: m[2].trim().toLowerCase() };
  return { name: "", email: raw.trim().toLowerCase() };
}

export type WebsiteEmailParsed = {
  name: string;
  email: string;
  phone: string;
  position: string;
  resumeUrl: string;
  coverLetter: string;
  qualification: string;
  currentCompany: string;
  currentCtc: string;
  expectedCtc: string;
  noticePeriod: string;
  experience: string;
  education: string;
  skills: string;
  location: string;
};

function cleanJobPosition(raw: string): string {
  return raw
    .replace(/\s*\[\d+\]\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseWebsiteApplicationEmail(
  bodyText: string,
  subject: string,
  websiteSenderEmail = "sales@enertechups.com"
): WebsiteEmailParsed {
  // Handle single-line `Label: value` (skip trailing blank/newline)
  const pick = (labels: string[]): string => {
    for (const label of labels) {
      const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`^\\s*${escaped}\\s*[:\\-]\\s*([^\\r\\n]+)$`, "im");
      const m = bodyText.match(re);
      if (m?.[1]?.trim()) return m[1].trim();
    }
    return "";
  };

  let email = pick(["Email", "E-mail", "Candidate Email", "Email Address", "Mail"]);
  if (!email) {
    const allEmails = bodyText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    const candidateMail = allEmails.find(
      (e) =>
        e.toLowerCase() !== websiteSenderEmail.toLowerCase() &&
        !e.toLowerCase().endsWith("@enertechups.com")
    );
    if (candidateMail) email = candidateMail.toLowerCase();
  } else {
    const m = email.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (m) email = m[0].toLowerCase();
  }

  let name = pick(["Full Name", "Candidate Name", "Name", "Applicant"]);
  if (!name && subject) {
    const subMatch = subject.match(/(?:Application|Candidate|Resume)\s*(?:from|for|-|:)\s*([^-|()]+)/i);
    if (subMatch && !/for the position/i.test(subMatch[1])) name = subMatch[1].trim();
  }

  let phone = pick(["Phone", "Mobile", "Contact", "WhatsApp", "Phone Number", "Contact No"]);
  if (!phone) {
    const pm = bodyText.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/);
    if (pm) phone = pm[0];
  }

  // Extract Job Opening / Position from body or WordPress subject
  let position = pick(["Job Opening", "Position Applied", "Position", "Role", "Applied For", "Job Title", "Vacancy", "Post"]);
  if (!position && subject) {
    const posMatch = subject.match(/(?:for\s+(?:the\s+)?(?:position|role|post|opening)|Job Opening)\s*[:\-]?\s*(.+)$/i);
    if (posMatch?.[1]) position = posMatch[1].trim();
  }
  position = cleanJobPosition(position);

  // Extract Resume URL (handles both `Resume: https://...` and multiline `Resume:\nhttps://...`)
  let resumeUrl = "";
  const resumeLabelMatch = bodyText.match(/(?:Resume|CV|Curriculum Vitae)\s*(?:Link|URL)?\s*[:\-]\s*(https?:\/\/[^\s<>]+)/i);
  if (resumeLabelMatch?.[1]) {
    resumeUrl = resumeLabelMatch[1].replace(/[),.]+$/, "").trim();
  } else {
    const pdfLinkMatch = bodyText.match(/https?:\/\/[^\s<>]+\.(?:pdf|docx?|PDF|DOCX?)(?:\?[^\s<>]*)?/);
    if (pdfLinkMatch?.[0]) resumeUrl = pdfLinkMatch[0].trim();
  }

  const coverLetter = pick(["Cover letter", "Cover Letter", "Message", "Summary", "About"]);
  let currentCompany = pick(["Current Company", "Current Employer", "Company", "Organization", "Organisation"]);
  if (!currentCompany && coverLetter) {
    const exMatch = coverLetter.match(/\b(?:Ex\.?\s+|Currently\s+(?:at|with)\s+|Working\s+(?:at|with)\s+)([A-Za-z0-9 &.,-]{2,60})/i);
    if (exMatch?.[1]) {
      currentCompany = coverLetter.trim().length <= 65 ? coverLetter.trim() : exMatch[1].trim();
    }
  }

  const qualification = pick(["Qualification", "Highest Qualification", "Degree"]);
  const education = pick(["Education", "Academic"]) || qualification;
  const currentCtc = pick(["Current CTC", "Present CTC", "Current Salary", "Present Salary"]);
  const expectedCtc = pick(["Expected CTC", "Expected Salary"]);
  const noticePeriod = pick(["Notice Period", "Notice"]);
  const experience = pick(["Experience", "Total Experience", "Work Experience"]);
  const location = pick(["Location", "City", "Current Location"]);
  const skills = pick(["Skills", "Key Skills", "Technical Skills"]);

  return {
    name,
    email,
    phone,
    position,
    resumeUrl,
    coverLetter,
    qualification,
    currentCompany,
    currentCtc,
    expectedCtc,
    noticePeriod,
    experience,
    education,
    skills,
    location,
  };
}

export async function fetchAndStoreResumeFromUrl(resumeUrl: string, website = "enertechups.com"): Promise<{
  resumeKey: string;
  resumeName: string;
  parsedResume: ReturnType<ReturnType<typeof getResumeParser>["parse"]>;
} | null> {
  if (!resumeUrl || !/^https?:\/\//i.test(resumeUrl)) return null;
  try {
    const url = new URL(resumeUrl);
    const siteHost = new URL(website.includes("://") ? website : `https://${website}`).hostname.replace(/^www\./, "");
    if (url.protocol !== "https:" || url.port || url.username || url.password ||
        (url.hostname !== siteHost && url.hostname !== `www.${siteHost}`)) return null;

    const res = await fetch(url, { signal: AbortSignal.timeout(12_000), redirect: "error" });
    if (!res.ok || res.headers.get("content-type")?.toLowerCase().includes("text/html")) {
      await res.body?.cancel();
      return null;
    }
    if (!res.body) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 10 * 1024 * 1024) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    if (!size) return null;
    const buf = Buffer.concat(chunks, size);

    // Reject HTML error pages returned with 200 status
    const head = buf.slice(0, 64).toString("utf8").trim().toLowerCase();
    if (head.startsWith("<!doctype") || head.startsWith("<html")) return null;

    const urlPath = new URL(resumeUrl).pathname;
    const rawName = decodeURIComponent(urlPath.split("/").pop() || "resume.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
    const resumeName = /\.(pdf|docx?|txt)$/i.test(rawName) ? rawName : `${rawName}.pdf`;
    const resumeKey = await getStorage().save("resumes", resumeName, buf);

    let parsedResume: ReturnType<ReturnType<typeof getResumeParser>["parse"]> = {
      name: "",
      email: "",
      phone: "",
      skills: "",
      experience: "",
      education: "",
    };
    try {
      const parser = getResumeParser();
      const text = await parser.extractText(buf, resumeName);
      if (text) parsedResume = parser.parse(text);
    } catch {
      // non-blocking
    }
    return { resumeKey, resumeName, parsedResume };
  } catch {
    return null;
  }
}

let activeSync: ReturnType<typeof receiveInbox> | undefined;

export function syncInboxFromGmail(maxMessages = 20) {
  activeSync ??= receiveInbox(maxMessages).finally(() => { activeSync = undefined; });
  return activeSync;
}

async function receiveInbox(maxMessages: number): Promise<{
  scanned: number;
  imported: number;
  accountEmail: string;
  websiteSenderEmail: string;
}> {
  const account = await getValidGmailAccount();
  if (!account) {
    throw new Error("No Gmail account connected. Connect HR Gmail in Settings → Channels first.");
  }

  const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
  const websiteSender = (setting?.websiteSenderEmail || "sales@enertechups.com").trim().toLowerCase();

  const queryStr = websiteSender
    ? `(from:${websiteSender} OR has:attachment) newer_than:30d`
    : `(has:attachment OR resume OR CV OR application) newer_than:30d`;

  const messages: { id: string }[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({ maxResults: String(maxMessages), q: queryStr });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(GMAIL_API + "/messages?" + params, {
      headers: { Authorization: "Bearer " + account.accessToken },
    });
    const page = await res.json();
    if (!res.ok) throw new Error(page.error?.message || "Failed to list Gmail messages");
    messages.push(...(page.messages ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);

  const openJobs = await db.job.findMany({ where: { status: "Open" } });
  let imported = 0;

  for (const msg of messages) {
    const already = await db.emailLog.findFirst({ where: { gmailMessageId: msg.id } });
    if (already) continue;

    const msgRes = await fetch(`${GMAIL_API}/messages/${msg.id}?format=full`, {
      headers: { Authorization: `Bearer ${account.accessToken}` },
    });
    if (msgRes.status === 404) continue;
    if (!msgRes.ok) throw new Error("Could not read Gmail message (" + msgRes.status + ")");
    const msgData = await msgRes.json();
    const headers: { name: string; value: string }[] = msgData.payload?.headers || [];
    const getHeader = (n: string) =>
      headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || "";

    const fromRaw = getHeader("From");
    const replyToRaw = getHeader("Reply-To");
    const subject = getHeader("Subject") || "(No subject)";
    const { name: senderName, email: senderEmail } = parseFromHeader(fromRaw);
    const { name: replyName, email: replyEmail } = parseFromHeader(replyToRaw);

    if (!senderEmail || senderEmail === account.email.toLowerCase()) continue;

    const isFromWebsite = websiteSender && senderEmail === websiteSender;
    const bodyText = extractBodyText(msgData.payload) || msgData.snippet || "";
    const parts = collectParts(msgData.payload);
    const resumePart = parts.find((p) => {
      const fn = (p.filename || "").toLowerCase();
      return fn.endsWith(".pdf") || fn.endsWith(".doc") || fn.endsWith(".docx");
    });

    if (!isFromWebsite && !resumePart && !/resume|cv|apply|application|vacancy/i.test(subject)) {
      continue;
    }

    let resumeKey = "";
    let resumeName = "";
    let parsedResume: ReturnType<ReturnType<typeof getResumeParser>["parse"]> = {
      name: "",
      email: "",
      phone: "",
      skills: "",
      experience: "",
      education: "",
    };

    if (resumePart?.body?.attachmentId && resumePart.filename) {
      const attRes = await fetch(
        `${GMAIL_API}/messages/${msg.id}/attachments/${resumePart.body.attachmentId}`,
        { headers: { Authorization: `Bearer ${account.accessToken}` } }
      );
      if (!attRes.ok) throw new Error("Could not receive Gmail attachment (" + attRes.status + ")");
      {
        const attJson = await attRes.json();
        if (attJson.data) {
          const b64 = String(attJson.data).replace(/-/g, "+").replace(/_/g, "/");
          const buf = Buffer.from(b64, "base64");
          resumeName = resumePart.filename;
          resumeKey = await getStorage().save("resumes", resumeName, buf);
          try {
            const parser = getResumeParser();
            const text = await parser.extractText(buf, resumeName);
            parsedResume = parser.parse(text || "");
          } catch {
            // non-blocking
          }
        }
      }
    }

    const bodyParsed = parseWebsiteApplicationEmail(bodyText, subject, websiteSender);

    // If website email linked a PDF/DOCX resume URL (e.g. WP Job Openings), fetch & parse it into PostgreSQL
    if (!resumeKey && bodyParsed.resumeUrl) {
      const fetched = await fetchAndStoreResumeFromUrl(bodyParsed.resumeUrl, setting?.website);
      if (fetched) {
        resumeKey = fetched.resumeKey;
        resumeName = fetched.resumeName;
        parsedResume = fetched.parsedResume;
      }
    }

    const candidateEmail = (
      bodyParsed.email ||
      parsedResume.email ||
      (replyEmail && replyEmail !== websiteSender ? replyEmail : "") ||
      (!isFromWebsite ? senderEmail : "")
    ).toLowerCase();

    const candidateName =
      bodyParsed.name ||
      parsedResume.name ||
      (replyName && !isFromWebsite ? replyName : "") ||
      (!isFromWebsite ? senderName : "") ||
      (candidateEmail ? candidateEmail.split("@")[0] : "Website Applicant");

    if (!candidateEmail && !resumeKey && !bodyParsed.phone && !bodyParsed.resumeUrl) continue;

    let candidate = candidateEmail
      ? await db.candidate.findFirst({ where: { email: candidateEmail } })
      : null;

    const extractedPatch = {
      appliedPosition: bodyParsed.position || "",
      qualification: bodyParsed.qualification || parsedResume.qualification || "",
      currentCompany: bodyParsed.currentCompany || parsedResume.currentCompany || "",
      currentCtc: bodyParsed.currentCtc || parsedResume.currentCtc || "",
      expectedCtc: bodyParsed.expectedCtc || parsedResume.expectedCtc || "",
      noticePeriod: bodyParsed.noticePeriod || parsedResume.noticePeriod || "",
      skills: bodyParsed.skills || parsedResume.skills || "",
      experience: bodyParsed.experience || parsedResume.experience || "",
      education: bodyParsed.education || parsedResume.education || "",
      location: bodyParsed.location || parsedResume.location || "",
      externalResumeUrl: bodyParsed.resumeUrl || "",
    };

    if (!candidate) {
      candidate = await db.candidate.create({
        data: {
          name: candidateName,
          email: candidateEmail,
          phone: bodyParsed.phone || parsedResume.phone,
          ...extractedPatch,
          resume: resumeKey,
          resumeName,
          source: isFromWebsite ? "Website Email" : "Gmail",
          introStatus: "Pending",
          testStatus: "Pending",
          notes: `Imported from ${senderEmail}\nSubject: ${subject}\n\n${bodyText.slice(0, 1200)}`,
        },
      });
      imported++;
    } else {
      await db.candidate.update({
        where: { id: candidate.id },
        data: {
          ...(resumeKey && !candidate.resume ? { resume: resumeKey, resumeName } : {}),
          ...(extractedPatch.externalResumeUrl && !candidate.externalResumeUrl ? { externalResumeUrl: extractedPatch.externalResumeUrl } : {}),
          ...(extractedPatch.appliedPosition && !candidate.appliedPosition ? { appliedPosition: extractedPatch.appliedPosition } : {}),
          ...(extractedPatch.qualification && !candidate.qualification ? { qualification: extractedPatch.qualification } : {}),
          ...(extractedPatch.currentCompany && !candidate.currentCompany ? { currentCompany: extractedPatch.currentCompany } : {}),
          ...(extractedPatch.currentCtc && !candidate.currentCtc ? { currentCtc: extractedPatch.currentCtc } : {}),
          ...(extractedPatch.expectedCtc && !candidate.expectedCtc ? { expectedCtc: extractedPatch.expectedCtc } : {}),
          ...(extractedPatch.noticePeriod && !candidate.noticePeriod ? { noticePeriod: extractedPatch.noticePeriod } : {}),
          ...(extractedPatch.skills && !candidate.skills ? { skills: extractedPatch.skills } : {}),
          ...(extractedPatch.experience && !candidate.experience ? { experience: extractedPatch.experience } : {}),
          ...(extractedPatch.education && !candidate.education ? { education: extractedPatch.education } : {}),
          ...(extractedPatch.location && !candidate.location ? { location: extractedPatch.location } : {}),
        },
      });
    }

    // Try auto-linking to a matching Open Vacancy (ignoring hyphen/spacing differences)
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const haystack = norm(`${bodyParsed.position} ${subject}`);
    const matchedJob = openJobs.find((j) => {
      const jt = norm(j.title);
      return jt.length > 2 && haystack.includes(jt);
    });
    if (matchedJob) {
      const existingApp = await db.application.findUnique({
        where: { candidateId_jobId: { candidateId: candidate.id, jobId: matchedJob.id } },
      });
      if (!existingApp) {
        await db.application.create({
          data: {
            candidateId: candidate.id,
            jobId: matchedJob.id,
            stage: "Applied",
            status: "Active",
            history: { create: { previousStage: "", newStage: "Applied" } },
          },
        });
      }
    }

    await db.emailLog.create({
      data: {
        candidateId: candidate.id,
        fromEmail: senderEmail,
        toEmail: account.email,
        subject,
        body: bodyText.slice(0, 1500) || subject,
        direction: "INBOUND",
        gmailMessageId: msg.id,
        status: "RECEIVED",
      },
    });
  }

  await db.gmailAccount.update({
    where: { id: account.id },
    data: { lastSyncAt: new Date(), lastSyncCount: imported },
  });

  return { scanned: messages.length, imported, accountEmail: account.email, websiteSenderEmail: websiteSender };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
