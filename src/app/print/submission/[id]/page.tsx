"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, ExternalLink, Loader2, Printer, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiClient, TestSubmission, WorkspaceSetting } from "@/lib/client";
import { displayCompanyName } from "@/lib/constants";
import { formatDateTime } from "@/components/shared";
import { EuplDossierView } from "@/components/eupl-dossier";
import { AnswerValue, SubmissionExtrasSection } from "@/components/submission-answer-view";
import { EuplFormData, mapAnswersToEuplFormData, normalizeEuplFormData } from "@/lib/eupl-form";

export default function PrintSubmissionPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || "";
  const [sub, setSub] = useState<TestSubmission | null>(null);
  const [company, setCompany] = useState<WorkspaceSetting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([apiClient.getSubmission(id), apiClient.getSettings()])
      .then(([s, c]) => {
        setSub(s);
        setCompany(c);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load submission"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Preparing Enertech formatted sheet…
      </div>
    );
  }

  if (error || !sub) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-red-600">
        {error || "Submission not found (please sign in as HR first)."}
      </div>
    );
  }

  const isIntro = sub.formType === "INFO_FORM";

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="no-print mx-auto mb-4 flex max-w-4xl items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {displayCompanyName(company?.companyName)} — {isIntro ? "Candidate Intro Dossier" : "Aptitude Assessment Sheet"}
        </p>
        <div className="flex gap-2">
          {sub.externalResumeUrl && (
            <Button asChild variant="outline">
              <a href={sub.externalResumeUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> Open PDF Resume
              </a>
            </Button>
          )}
          <Button onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> Print / Save as PDF
          </Button>
        </div>
      </div>

      <div className="print-sheet mx-auto max-w-4xl rounded-xl border bg-white p-8 shadow-sm text-slate-900">
        {/* Enertech Letterhead */}
        <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <img src="/api/settings/logo" alt="EnerTech" className="h-14 w-auto max-w-[220px] object-contain" />
            <div>
              <h1 className="text-xl font-bold">{displayCompanyName(company?.companyName)}</h1>
              <p className="text-xs text-slate-600">{company?.address || "Pune, Maharashtra, India"}</p>
              <p className="text-xs text-slate-500">
                {company?.website || "enertechups.com"} · {company?.hrEmail || "hr@enertechups.com"}
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              {isIntro ? "Candidate Information Dossier" : "Aptitude Assessment Report"}
            </p>
            <p className="font-medium">{sub.title}</p>
            <p>Submitted: {formatDateTime(sub.submittedAt)}</p>
            <p>Ref: ET/REC/{sub.id.slice(-6).toUpperCase()}</p>
          </div>
        </div>

        {/* Candidate Overview */}
        <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border bg-slate-50 p-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Candidate Name</p>
            <p className="font-semibold">{sub.candidate?.name}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Email / Phone</p>
            <p className="font-medium break-all">{sub.candidate?.email || "—"}</p>
            {sub.candidate?.phone && <p className="text-xs text-slate-600">{sub.candidate.phone}</p>}
          </div>
          <div>
            <p className="text-xs text-slate-500">Applied Position</p>
            <p className="font-medium">{sub.application?.job?.title || "General"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{isIntro ? "Form Status" : "Score & Result"}</p>
            {isIntro ? (
              <Badge variant="outline" className="mt-1 bg-white">Intro Submitted</Badge>
            ) : sub.maxScore > 0 ? (
              <p className="font-bold">
                {sub.score} / {sub.maxScore} ({sub.percentage}%){" "}
                <Badge variant="outline" className="ml-1 bg-white">
                  {sub.passed ? "PASS" : "REVIEW"}
                </Badge>
              </p>
            ) : (
              <Badge variant="outline" className="mt-1 bg-white">Submitted · HR review</Badge>
            )}
          </div>
        </div>

        {/* Structured EUPL/HR/FR/01 Dossier (for Intro Forms) or Test Responses */}
        {isIntro ? (
          <div className="mt-6 space-y-4">
            {(() => {
              let parsed: EuplFormData | null = null;
              if (sub.structuredFormJson) {
                try {
                  parsed = normalizeEuplFormData(JSON.parse(sub.structuredFormJson));
                } catch {
                  parsed = null;
                }
              }
              const dossier =
                parsed ||
                mapAnswersToEuplFormData(sub.answers || [], sub.candidate, sub.application?.job?.title || "");
              return <EuplDossierView data={dossier} printMode />;
            })()}
            <SubmissionExtrasSection sub={sub} />
          </div>
        ) : (
          <div className="mt-6">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Assessment Questions &amp; Responses
            </h2>
            <table className="w-full border-collapse border text-sm">
              <thead>
                <tr className="bg-slate-100 text-left text-xs uppercase text-slate-600">
                  <th className="border px-3 py-2 w-10">#</th>
                  <th className="border px-3 py-2 w-2/5">Field / Question</th>
                  <th className="border px-3 py-2">Response</th>
                  <th className="border px-3 py-2 text-right w-24">Marks</th>
                </tr>
              </thead>
              <tbody>
                {(sub.answers || []).map((a, idx) => (
                  <tr key={a.id}>
                    <td className="border px-3 py-2 align-top text-slate-500">{idx + 1}</td>
                    <td className="border px-3 py-2 align-top font-medium">{a.questionText}</td>
                    <td className="border px-3 py-2 align-top">
                      <AnswerValue value={a.answerText} />
                      {a.correctOption && (
                        <p className="mt-1 text-xs text-slate-500">
                          Expected: {a.correctOption}
                        </p>
                      )}
                    </td>
                    <td className="border px-3 py-2 align-top text-right tabular-nums">
                      <span className="inline-flex items-center justify-end gap-1">
                        {a.isCorrect === true && <CheckCircle2 aria-label="Correct" className="h-4 w-4 text-emerald-600" />}
                        {a.isCorrect === false && <XCircle aria-label="Incorrect" className="h-4 w-4 text-red-500" />}
                        {a.maxMarks > 0 ? `${a.marksAwarded} / ${a.maxMarks}` : "Review"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {sub.hrRemarks && (
          <div className="mt-6 rounded-lg border p-4 text-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">HR / Technical Panel Remarks</p>
            <p className="mt-1 whitespace-pre-line">{sub.hrRemarks}</p>
          </div>
        )}

        <div className="mt-10 flex justify-between border-t pt-4 text-xs text-slate-500">
          <span>Generated by {company?.companyName || "Enertech"} HR OS</span>
          <span>HR / Interviewer Signature: ________________________</span>
        </div>
      </div>
    </div>
  );
}
