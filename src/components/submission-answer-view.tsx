"use client";

import { ExternalLink, FileText, Image as ImageIcon, Paperclip } from "lucide-react";
import { TestSubmission } from "@/lib/client";

const URL_TOKEN_RE = /(https?:\/\/[^\s,]+|\/api\/resumes\?[^\s,]+)/gi;
const HAS_URL_RE = /(https?:\/\/[^\s,]+|\/api\/resumes\?[^\s,]+)/i;

function extractDriveId(url: string): string | null {
  const m1 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m1) return m1[1];
  const m2 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m2) return m2[1];
  return null;
}

function isImageUrl(url: string): boolean {
  const clean = url.split("?")[0].toLowerCase();
  return /\.(png|jpe?g|webp|gif|bmp|svg)$/.test(clean);
}

function isPdfUrl(url: string): boolean {
  const clean = url.split("?")[0].toLowerCase();
  return clean.endsWith(".pdf");
}

function normalizeDisplayHref(url: string): string {
  const driveId = extractDriveId(url);
  if (driveId) return `https://drive.google.com/file/d/${driveId}/view`;
  return url;
}

type CustomFieldEntry = { id?: string; label?: string; type?: string; value?: string };

function CustomFieldList({ fields }: { fields: CustomFieldEntry[] }) {
  return (
    <dl className="space-y-1.5">
      {fields.map((field, index) => {
        let file: { name?: string; storageKey?: string } | null = null;
        try {
          file = JSON.parse(field.value || "");
        } catch {
          file = null;
        }
        const storageUrl = (field.type === "FILE" || field.type === "IMAGE") && typeof file?.storageKey === "string" && file.storageKey.startsWith("candidate-forms/") ? `/api/resumes?key=${encodeURIComponent(file.storageKey)}` : null;
        const isImg = field.type === "IMAGE" || (storageUrl ? isImageUrl(file?.storageKey || "") : false);
        return (
          <div key={field.id || index} className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[9rem_1fr]">
            <dt className="text-xs font-medium text-muted-foreground">{field.label || "Answer"}</dt>
            <dd className="text-sm whitespace-pre-wrap break-words">
              {storageUrl ? (
                <div className="space-y-1">
                  {isImg && (
                    <a href={storageUrl} target="_blank" rel="noopener noreferrer" className="block">
                      <img
                        src={storageUrl}
                        alt={file?.name || field.label || "Uploaded image"}
                        className="max-h-32 max-w-[220px] rounded-md border bg-white object-contain p-1"
                      />
                    </a>
                  )}
                  <a className="inline-flex items-center gap-1 text-xs font-medium text-primary underline" href={storageUrl} target="_blank" rel="noreferrer">
                    {isImg ? <ImageIcon className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                    {file?.name || "Open upload"}
                  </a>
                </div>
              ) : (
                <AnswerValue value={field.value} />
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function parseCustomFields(text: string): CustomFieldEntry[] | null {
  try {
    const fields = JSON.parse(text) as CustomFieldEntry[];
    if (Array.isArray(fields) && fields.every((field) => field && typeof field === "object" && typeof field.value === "string" && typeof field.label === "string" && typeof field.type === "string")) {
      return fields;
    }
  } catch {
    // Existing free-text and URL answers continue through the standard renderer.
  }
  return null;
}

/**
 * Renders any submitted form answer cleanly: plain text plus clickable badges
 * and inline previews for PDFs, images, Google Drive uploads, and external links.
 */
export function AnswerValue({ value }: { value?: string | null }) {
  const text = (value || "").trim();
  if (!text) return <span>—</span>;

  const customFields = parseCustomFields(text);
  if (customFields) {
    return <CustomFieldList fields={customFields} />;
  }

  const matches = [...text.matchAll(URL_TOKEN_RE)].map((m) => m[0]);
  if (matches.length === 0) {
    return <span className="whitespace-pre-line break-words">{text}</span>;
  }

  const leftover = text
    .replace(URL_TOKEN_RE, "")
    .replace(/^[\s,;]+|[\s,;]+$/g, "")
    .replace(/\s*,\s*,/g, ",")
    .trim();

  return (
    <div className="space-y-1.5">
      {leftover && <p className="whitespace-pre-line break-words">{leftover}</p>}
      <div className="flex flex-wrap gap-2">
        {matches.map((rawUrl, i) => {
          const href = normalizeDisplayHref(rawUrl);
          const driveId = extractDriveId(rawUrl);
          const image = isImageUrl(rawUrl);
          const pdf = isPdfUrl(rawUrl);

          return (
            <div key={`${rawUrl}-${i}`} className="inline-flex flex-col gap-1">
              {image && (
                <a href={href} target="_blank" rel="noopener noreferrer" className="block">
                  <img
                    src={href}
                    alt={`Uploaded image ${i + 1}`}
                    className="max-h-32 max-w-[220px] rounded-md border bg-white object-contain p-1"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                </a>
              )}
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-primary/25 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10"
              >
                {image ? (
                  <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                ) : pdf || driveId ? (
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Paperclip className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  {driveId
                    ? `Open Drive File${matches.length > 1 ? ` #${i + 1}` : ""}`
                    : image
                      ? `Open Image${matches.length > 1 ? ` #${i + 1}` : ""}`
                      : pdf
                        ? `Open PDF${matches.length > 1 ? ` #${i + 1}` : ""}`
                        : "Open Link"}
                </span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
              </a>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Displays all attachments (PDFs, images, Drive files) and raw submitted fields
 * below the structured EUPL dossier so new/custom Google Form questions or extra
 * uploads are never hidden.
 */
export function SubmissionExtrasSection({ sub }: { sub: TestSubmission }) {
  const answers = sub.answers || [];
  const withLinks = answers.filter((a) => HAS_URL_RE.test(a.answerText || ""));
  const customFields = answers.filter((a) => a.questionType === "FIELDS");
  const hasRawExternal = sub.source === "GOOGLE_FORM" && answers.length > 0;

  if (withLinks.length === 0 && customFields.length === 0 && !hasRawExternal) return null;

  return (
    <div className="space-y-3 rounded-xl border bg-muted/20 p-3.5">
      {withLinks.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Submitted Files, Images &amp; Links ({withLinks.length})
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {withLinks.map((a) => (
              <div key={a.id} className="rounded-lg border bg-background p-2.5 text-xs space-y-1">
                <p className="font-medium text-muted-foreground">{a.questionText}</p>
                <AnswerValue value={a.answerText} />
              </div>
            ))}
          </div>
        </div>
      )}

      {customFields.map((answer) => {
        const fields = parseCustomFields(answer.answerText);
        if (!fields) return null;
        return (
          <div key={answer.id} className="rounded-lg border bg-background p-3">
            <p className="mb-2 text-sm font-medium">{answer.questionText}</p>
            <CustomFieldList fields={fields} />
          </div>
        );
      })}

      {hasRawExternal && (
        <details className="group">
          <summary className="cursor-pointer select-none text-xs font-semibold text-muted-foreground hover:text-foreground">
            View All Raw Google Form Fields ({answers.length})
          </summary>
          <div className="mt-2 overflow-hidden rounded-lg border bg-background">
            <table className="w-full text-xs">
              <tbody>
                {answers.map((a, idx) => (
                  <tr key={a.id} className="border-b last:border-0">
                    <td className="w-2/5 border-r bg-muted/30 px-3 py-2 align-top font-medium text-muted-foreground">
                      {idx + 1}. {a.questionText}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <AnswerValue value={a.answerText} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
