"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, Mail, Printer, Save, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiClient, TestSubmission, WorkspaceSetting } from "@/lib/client";
import { displayCompanyName } from "@/lib/constants";
import { formatDateTime } from "@/components/shared";
import { EmailComposerDialog } from "@/components/email-composer-dialog";
import { EuplDossierView } from "@/components/eupl-dossier";
import { AnswerValue, SubmissionExtrasSection } from "@/components/submission-answer-view";
import { EuplFormData, mapAnswersToEuplFormData, normalizeEuplFormData } from "@/lib/eupl-form";

export function SubmissionDetailDialog({
  open,
  onOpenChange,
  submissionId,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submissionId: string | null;
  onUpdated?: () => void;
}) {
  const [sub, setSub] = useState<TestSubmission | null>(null);
  const [company, setCompany] = useState<WorkspaceSetting | null>(null);
  const [loading, setLoading] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);

  useEffect(() => {
    if (!open || !submissionId) return;
    setLoading(true);
    Promise.all([apiClient.getSubmission(submissionId), apiClient.getSettings().catch(() => null)])
      .then(([s, ws]) => {
        setSub(s);
        setCompany(ws);
        setRemarks(s.hrRemarks || "");
        const map: Record<string, number> = {};
        for (const a of s.answers || []) map[a.id] = a.marksAwarded;
        setScores(map);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load submission"))
      .finally(() => setLoading(false));
  }, [open, submissionId]);

  async function saveEvaluation() {
    if (!sub) return;
    setSaving(true);
    try {
      const updated = await apiClient.gradeSubmission(sub.id, {
        answerScores: scores,
        hrRemarks: remarks,
      });
      setSub(updated);
      toast.success("Evaluation & remarks saved");
      onUpdated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save evaluation");
    } finally {
      setSaving(false);
    }
  }

  const isIntro = sub?.formType === "INFO_FORM";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl thin-scrollbar">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-3 min-w-0">
                <img src="/api/settings/logo" alt="EnerTech" className="h-9 w-auto max-w-[150px] shrink-0 object-contain" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary">
                    {displayCompanyName(company?.companyName)}
                  </span>
                  <span className="block truncate text-base font-bold">
                    {sub?.title || "Form Submission"}
                  </span>
                </span>
              </span>
              {sub && (
                <div className="flex items-center gap-2">
                  {sub.externalResumeUrl && (
                    <Button asChild size="sm" variant="outline">
                      <a href={sub.externalResumeUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="mr-1.5 h-4 w-4" /> PDF Resume
                      </a>
                    </Button>
                  )}
                  <Button asChild size="sm" variant="outline">
                    <a href={`/print/submission/${sub.id}`} target="_blank" rel="noopener noreferrer">
                      <Printer className="mr-1.5 h-4 w-4" /> Print Enertech PDF
                    </a>
                  </Button>
                  <Button size="sm" onClick={() => setEmailOpen(true)} disabled={!sub.candidate?.email}>
                    <Mail className="mr-1.5 h-4 w-4" /> Send Email
                  </Button>
                </div>
              )}
            </DialogTitle>
            <DialogDescription>
              {sub
                ? `${sub.candidate?.name} (${sub.candidate?.email || sub.candidate?.phone || "no contact"}) · Submitted ${formatDateTime(sub.submittedAt)}`
                : "Loading details…"}
            </DialogDescription>
          </DialogHeader>

          {loading || !sub ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading Enertech formatted sheet…
            </div>
          ) : (
            <div className="space-y-4">
              {/* Enertech Dossier Header */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border bg-sky-50/40 p-4 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Candidate</p>
                  <p className="font-semibold">{sub.candidate?.name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Form Type</p>
                  <Badge variant="outline" className="mt-1 bg-white">
                    {isIntro ? "Intro + PDF Resume" : "Role Aptitude Test"}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Applied Role</p>
                  <p className="font-medium">{sub.application?.job?.title || "General"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{isIntro ? "Status" : "Score & Result"}</p>
                  {isIntro ? (
                    <Badge className="mt-1 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Submitted</Badge>
                  ) : sub.maxScore > 0 ? (
                    <p className="font-bold">
                      {sub.score} / {sub.maxScore} ({sub.percentage}%)
                    </p>
                  ) : (
                    <Badge variant="outline" className="mt-1 bg-white">Submitted · HR review</Badge>
                  )}
                </div>
              </div>

              {/* Structured EUPL/HR/FR/01 Dossier for Intro Forms, or Q&A table for Tests */}
              {isIntro ? (
                <div className="space-y-4">
                  <EuplDossierView
                    key={sub.id + (sub.structuredFormJson?.length || 0)}
                    data={(() => {
                      let parsed: EuplFormData | null = null;
                      if (sub.structuredFormJson) {
                        try {
                          parsed = normalizeEuplFormData(JSON.parse(sub.structuredFormJson));
                        } catch {
                          parsed = null;
                        }
                      }
                      return (
                        parsed ||
                        mapAnswersToEuplFormData(
                          sub.answers || [],
                          sub.candidate,
                          sub.application?.job?.title || ""
                        )
                      );
                    })()}
                    onSaveOfficeUse={async (updatedEupl) => {
                      const updated = await apiClient.gradeSubmission(sub.id, {
                        structuredFormJson: JSON.stringify(updatedEupl),
                        hrRemarks: remarks,
                      });
                      setSub(updated);
                      toast.success("EUPL/HR/FR/01 evaluation saved");
                      onUpdated?.();
                    }}
                  />
                  <SubmissionExtrasSection sub={sub} />
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium w-2/5">Field / Question</th>
                        <th className="px-4 py-2.5 font-medium">Candidate Response</th>
                        <th className="px-4 py-2.5 text-right font-medium w-28">Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(sub.answers || []).map((a, idx) => (
                        <tr key={a.id} className="border-b last:border-0">
                          <td className="px-4 py-3 align-top font-medium text-muted-foreground">
                            {idx + 1}. {a.questionText}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <AnswerValue value={a.answerText} />
                            {a.correctOption && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                Expected: <span className="font-medium text-foreground">{a.correctOption}</span>
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top text-right">
                            {a.maxMarks > 0 ? (
                              <div className="inline-flex items-center gap-1">
                                {a.isCorrect === true && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                                {a.isCorrect === false && <XCircle className="h-3.5 w-3.5 text-red-500" />}
                                <Input
                                  type="number"
                                  min={0}
                                  max={a.maxMarks}
                                  value={scores[a.id] ?? 0}
                                  onChange={(e) => setScores((p) => ({ ...p, [a.id]: Number(e.target.value) || 0 }))}
                                  className="h-7 w-14 text-center text-xs"
                                />
                                <span className="text-xs text-muted-foreground">/{a.maxMarks}</span>
                              </div>
                            ) : (
                              <Badge variant="outline" className="text-xs font-normal">Review</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="hr-remarks">HR / Panel Remarks</Label>
                <Textarea
                  id="hr-remarks"
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Evaluation notes for this candidate…"
                />
              </div>

              <div className="flex justify-end">
                <Button variant="outline" onClick={saveEvaluation} disabled={saving}>
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save Evaluation &amp; Remarks
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {sub?.candidate?.email && (
        <EmailComposerDialog
          open={emailOpen}
          onOpenChange={setEmailOpen}
          toEmail={sub.candidate.email}
          candidateId={sub.candidate.id}
          defaultTemplateSlug={isIntro ? "aptitude-test-invite" : sub.passed ? "post-test-shortlist" : "application-rejected"}
          vars={{
            candidate_name: sub.candidate.name,
            candidate_email: sub.candidate.email,
            job_title: sub.application?.job?.title || "Enertech Position",
            test_title: sub.title,
            test_score: `${sub.score}/${sub.maxScore} (${sub.percentage}%)`,
          }}
        />
      )}
    </>
  );
}
